import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWithApiFallback } from '../api/client';

const SUCCESS_STATUSES = new Set(['COMPLETED', 'PAID', 'IN_ESCROW', 'SUCCESS', 'SUCCESSFUL']);
const FAILURE_STATUSES = new Set(['FAILED', 'REJECTED', 'CANCELLED', 'CANCELED', 'EXPIRED']);

async function getAuthHeaders(includeJson = false) {
  const headers = includeJson ? { 'Content-Type': 'application/json' } : {};
  try {
    const token = await AsyncStorage.getItem('token');
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // ignore storage errors
  }
  return headers;
}

function normalizeStatus(rawStatus) {
  const upper = String(rawStatus || '').trim().toUpperCase();
  if (upper === 'PAID' || upper === 'IN_ESCROW' || upper === 'SUCCESS' || upper === 'SUCCESSFUL') {
    return 'COMPLETED';
  }
  if (upper === 'CANCELLED' || upper === 'CANCELED' || upper === 'EXPIRED') {
    return 'FAILED';
  }
  return upper || 'PENDING';
}

function extractFailureReason(data) {
  if (!data || typeof data !== 'object') return null;
  if (typeof data.failure_message === 'string' && data.failure_message.trim()) {
    return data.failure_message.trim();
  }
  const record = data.data && typeof data.data === 'object' ? data.data : data;
  if (typeof record.failure_message === 'string' && record.failure_message.trim()) {
    return record.failure_message.trim();
  }
  const reason = record.failureReason || data.failureReason;
  if (typeof reason === 'string' && reason.trim()) return reason.trim();
  if (reason && typeof reason === 'object') {
    const msg = reason.failureMessage || reason.message || reason.failureCode;
    if (msg) return String(msg);
  }
  const rej = record.rejectionReason || data.rejectionReason;
  if (typeof rej === 'string' && rej.trim()) return rej.trim();
  if (rej && typeof rej === 'object') {
    const msg = rej.rejectionMessage || rej.rejectionCode;
    if (msg) return String(msg);
  }
  return data.error || data.message || null;
}

const PAID_STEPS = new Set([
  'WAIT_FOR_KITCHEN',
  'KITCHEN_PREPARING',
  'FINDING_RIDER',
  'RIDER_TO_KITCHEN',
  'RIDER_ON_THE_WAY',
  'DELIVERED',
]);

function normalizeNextStep(raw) {
  const clean = String(raw || '').trim().toUpperCase();
  return clean || null;
}

export function validateCameroonPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let national = digits;
  if (digits.startsWith('237') && digits.length === 12) {
    national = digits.slice(3);
  }
  if (!/^6\d{8}$/.test(national)) {
    return {
      valid: false,
      error: 'Enter a valid 9-digit Cameroon MTN MoMo number (e.g. 670 12 34 56).',
    };
  }
  return { valid: true, national, msisdn: `237${national}` };
}

export function detectProvider() {
  return 'MTN_MOMO_CMR';
}

export function formatPhoneDisplay(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const national = digits.startsWith('237') && digits.length === 12 ? digits.slice(3) : digits;
  if (national.length !== 9) return rawPhone;
  return `${national.slice(0, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`;
}

export async function initiatePayment({ phone, amount, orderId }) {
  const validation = validateCameroonPhone(phone);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) {
    throw new Error('Order ID is required to initiate payment.');
  }

  const numericAmount = Math.round(Number(amount || 0));
  if (!Number.isFinite(numericAmount) || numericAmount < 100) {
    throw new Error('Payment amount must be at least 100 XAF.');
  }

  const headers = await getAuthHeaders(true);

  const response = await fetchWithApiFallback('/payments/initiate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      order_id: cleanOrderId,
      phone_number: validation.national,
      momo_provider: 'MTN_MOMO_CMR',
      amount: numericAmount,
    }),
  });

  const data = await response.json().catch(() => ({}));
  const nested = data?.data && typeof data.data === 'object' ? data.data : {};
  const depositId = data.depositId || data.deposit_id || nested.depositId || nested.deposit_id || null;
  const status = normalizeStatus(data.status || nested.status || 'PENDING');
  const nextStep = normalizeNextStep(data.next_step || nested.next_step);
  const failureMessage = extractFailureReason(data);
  const prepTime = data.prep_time ?? nested.prep_time ?? null;

  // Handle HTTP 409 cleanly (alreadyPaid or inFlight payment on this order)
  if (response.status === 409) {
    if (data.alreadyPaid === true || (nextStep && PAID_STEPS.has(nextStep))) {
      return {
        ...data,
        success: true,
        alreadyPaid: true,
        depositId: depositId ? String(depositId) : null,
        status: 'COMPLETED',
        next_step: nextStep && PAID_STEPS.has(nextStep) ? nextStep : 'WAIT_FOR_KITCHEN',
        prep_time: prepTime,
        order_id: data.order_id || cleanOrderId,
      };
    }
    if (data.inFlight === true && depositId) {
      return {
        ...data,
        success: true,
        inFlight: true,
        depositId: String(depositId),
        status: normalizeStatus(data.status || nested.status || 'PENDING'),
        next_step: nextStep || 'CONFIRM_MOMO_PIN',
        prep_time: prepTime,
        order_id: data.order_id || cleanOrderId,
      };
    }
    return {
      ...data,
      success: false,
      conflict: true,
      depositId: depositId ? String(depositId) : null,
      status,
      next_step: nextStep || (depositId ? 'CONFIRM_MOMO_PIN' : 'RETRY_PAYMENT'),
      failure_message: failureMessage || 'A payment attempt is already in progress for this order.',
      error: failureMessage || 'A payment attempt is already in progress for this order.',
      order_id: data.order_id || cleanOrderId,
    };
  }

  // Handle already-paid response even if returned with HTTP 200
  if (data.alreadyPaid === true || (nextStep && PAID_STEPS.has(nextStep))) {
    return {
      ...data,
      success: true,
      alreadyPaid: true,
      depositId: depositId ? String(depositId) : null,
      status: 'COMPLETED',
      next_step: nextStep && PAID_STEPS.has(nextStep) ? nextStep : 'WAIT_FOR_KITCHEN',
      prep_time: prepTime,
      order_id: data.order_id || cleanOrderId,
    };
  }

  // Handle API-driven retry state cleanly (do not throw opaque error or discard order)
  if (
    nextStep === 'RETRY_PAYMENT' ||
    ((!response.ok || data.success === false || status === 'REJECTED' || status === 'FAILED') &&
      (failureMessage || nextStep))
  ) {
    const resolvedMessage = failureMessage || 'Could not initiate Mobile Money payment.';
    return {
      ...data,
      success: false,
      depositId: depositId ? String(depositId) : null,
      status: status === 'PENDING' ? 'FAILED' : status,
      next_step: 'RETRY_PAYMENT',
      failure_message: resolvedMessage,
      error: resolvedMessage,
      order_id: data.order_id || cleanOrderId,
    };
  }

  if (!response.ok || data.success === false || !depositId) {
    throw new Error(failureMessage || 'Could not initiate Mobile Money payment.');
  }

  return {
    ...data,
    success: true,
    depositId: String(depositId),
    status,
    next_step: nextStep || 'CONFIRM_MOMO_PIN',
    prep_time: prepTime,
    failure_message: failureMessage,
    order_id: data.order_id || cleanOrderId,
    amount: data.amount ?? numericAmount,
    msisdn: data.msisdn || validation.msisdn,
    providerLabel: data.providerLabel || 'MTN Mobile Money',
  };
}

export async function getPaymentStatus(depositId, orderId = null) {
  const cleanDepositId = String(depositId || '').trim();
  if (!cleanDepositId) {
    const err = new Error('Invalid payment reference.');
    err.status = 400;
    throw err;
  }
  const qs = Platform.OS === 'web' && orderId ? `?orderId=${encodeURIComponent(orderId)}` : '';
  const headers = await getAuthHeaders(false);
  const response = await fetchWithApiFallback(`/payments/status/${encodeURIComponent(cleanDepositId)}${qs}`, {
    headers,
  });
  const data = await response.json().catch(() => ({}));
  const nested = data?.data && typeof data.data === 'object' ? data.data : {};
  const nextStep = normalizeNextStep(data.next_step || nested.next_step);
  const failureMessage = extractFailureReason(data);
  const prepTime = data.prep_time ?? nested.prep_time ?? null;

  if (!response.ok || (data.success === false && !nextStep)) {
    const err = new Error(failureMessage || 'Could not verify payment status.');
    err.status = response.status;
    throw err;
  }

  return {
    ...data,
    success: data.success !== false,
    depositId: cleanDepositId,
    order_id: data.order_id || nested.order_id || orderId || null,
    status: normalizeStatus(data.status || nested.status || 'PENDING'),
    next_step: nextStep,
    prep_time: prepTime,
    failure_message: failureMessage,
    failureReason: failureMessage,
  };
}

async function checkOrderPaymentStatusFallback(orderId) {
  if (!orderId) return null;
  try {
    const headers = await getAuthHeaders(false);
    const res = await fetchWithApiFallback(`/orders/${encodeURIComponent(String(orderId))}/track`, {
      headers,
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    const ord = json?.order;
    const topNextStep = normalizeNextStep(json?.next_step || ord?.next_step);
    if (!ord && !topNextStep) return null;
    const payStatus = String(ord?.payment_status || '').toUpperCase();
    if ((topNextStep && PAID_STEPS.has(topNextStep)) || SUCCESS_STATUSES.has(payStatus)) {
      return {
        success: true,
        status: 'COMPLETED',
        next_step: topNextStep && PAID_STEPS.has(topNextStep) ? topNextStep : 'WAIT_FOR_KITCHEN',
        prep_time: json?.prep_time ?? ord?.prep_time ?? null,
        order: ord,
      };
    }
    if (
      topNextStep === 'RETRY_PAYMENT' ||
      String(ord?.status || '').toUpperCase() === 'CANCELLED' ||
      FAILURE_STATUSES.has(payStatus)
    ) {
      const msg =
        json?.failure_message ||
        ord?.failure_message ||
        'Mobile Money transaction failed or was cancelled.';
      return {
        success: false,
        status: 'FAILED',
        next_step: 'RETRY_PAYMENT',
        failure_message: msg,
        failureReason: msg,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function pollPaymentStatus(
  depositId,
  {
    orderId = null,
    onStatus,
    intervalMs = 3500,
    maxAttempts = 30,
    shouldStop,
  } = {},
) {
  let consecutiveErrors = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (shouldStop?.()) {
      return {
        success: false,
        status: 'CANCELLED_BY_CLIENT',
        next_step: 'CONFIRM_MOMO_PIN',
        error: 'Check your phone and enter your Mobile Money PIN. Tap "Check Payment Status" to verify.',
      };
    }

    try {
      const result = await getPaymentStatus(depositId, orderId);
      consecutiveErrors = 0;
      if (onStatus) onStatus(result, attempt);

      const step = normalizeNextStep(result.next_step);
      if ((step && PAID_STEPS.has(step)) || (!step && SUCCESS_STATUSES.has(result.status))) {
        return {
          ...result,
          success: true,
          status: 'COMPLETED',
          next_step: step && PAID_STEPS.has(step) ? step : 'WAIT_FOR_KITCHEN',
        };
      }
      if (step === 'RETRY_PAYMENT' || (!step && FAILURE_STATUSES.has(result.status))) {
        const msg =
          result.failure_message ||
          result.failureReason ||
          'Payment was declined or cancelled.';
        return {
          ...result,
          success: false,
          next_step: 'RETRY_PAYMENT',
          failure_message: msg,
          error: msg,
        };
      }
    } catch (err) {
      consecutiveErrors += 1;
      if (err?.status === 400) {
        return {
          success: false,
          status: 'FAILED',
          next_step: 'RETRY_PAYMENT',
          failure_message: err.message || 'Invalid payment reference.',
          error: err.message || 'Invalid payment reference.',
        };
      }
      if (orderId && (err?.status === 404 || consecutiveErrors >= 2)) {
        const orderCheck = await checkOrderPaymentStatusFallback(orderId);
        if (orderCheck?.status === 'COMPLETED') {
          return {
            success: true,
            depositId,
            status: 'COMPLETED',
            next_step: orderCheck.next_step || 'WAIT_FOR_KITCHEN',
            prep_time: orderCheck.prep_time ?? null,
          };
        }
        if (orderCheck?.status === 'FAILED') {
          return {
            success: false,
            depositId,
            status: 'FAILED',
            next_step: 'RETRY_PAYMENT',
            failure_message: orderCheck.failure_message || orderCheck.failureReason,
            error: orderCheck.failure_message || orderCheck.failureReason,
          };
        }
      }
      if (consecutiveErrors >= 5) {
        return {
          success: false,
          status: 'TIMEOUT',
          next_step: 'CONFIRM_MOMO_PIN',
          error:
            'We lost connection while confirming your payment. Check your phone and tap "Check Payment Status" before retrying.',
        };
      }
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return {
    success: false,
    status: 'TIMEOUT',
    next_step: 'CONFIRM_MOMO_PIN',
    error:
      'Check your phone and enter your Mobile Money PIN. Tap "Check Payment Status" if you already approved the prompt.',
  };
}

export async function requestOrderRefund({
  orderId,
  ticket = null,
  amount = null,
  depositId = null,
  reason,
  name,
  phone,
  email,
}) {
  const cleanOrderId = String(orderId || '').trim();
  const cleanReason = String(reason || '').trim();
  if (!cleanOrderId) {
    throw new Error('Order reference is required to request a refund.');
  }
  if (cleanReason.length < 5) {
    throw new Error('Please briefly describe why you are requesting a refund.');
  }

  const headers = await getAuthHeaders(true);

  if (Platform.OS === 'web') {
    const response = await fetchWithApiFallback(`/orders/${encodeURIComponent(cleanOrderId)}/refund-request`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        reason: cleanReason,
        name,
        phone,
        email,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      throw new Error(data.error || data.message || 'Could not submit your refund request.');
    }
    return data;
  }

  // On native mobile, api.zamdey.com exposes POST /support (not /orders/:id/refund-request).
  // Verify the order is actually paid before submitting to the live support queue.
  const trackRes = await fetchWithApiFallback(`/orders/${encodeURIComponent(cleanOrderId)}/track`, {
    headers: await getAuthHeaders(false),
  });
  const trackJson = await trackRes.json().catch(() => null);
  const ord = trackRes.ok ? trackJson?.order : null;
  if (!ord) {
    throw new Error('Order not found. Please contact support with your order number.');
  }
  const payStatus = String(ord.payment_status || '').toUpperCase();
  if (!['PAID', 'IN_ESCROW', 'COMPLETED', 'PARTIALLY_REFUNDED'].includes(payStatus)) {
    throw new Error('Only paid Mobile Money orders are eligible for a refund request.');
  }

  const orderTicket = ticket || ord.ticket || ord.ticket_number || cleanOrderId;
  const orderAmount = amount ?? ord.total_amount ?? ord.total ?? 0;
  const orderDepositId = depositId || ord.deposit_id || ord.depositId || null;

  const message = [
    'REFUND REQUEST',
    `Order ID: ${ord.id || cleanOrderId} (Ticket #${orderTicket})`,
    `Amount: ${Number(orderAmount).toLocaleString()} XAF`,
    orderDepositId ? `Deposit ID: ${orderDepositId}` : null,
    `Reason: ${cleanReason}`,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await fetchWithApiFallback('/support', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      category: 'Payment Issue',
      subject: `Refund Request · Order #${orderTicket}`,
      message,
      name: String(name || ord.customer_name || 'Zamdey Customer').trim(),
      phone: String(phone || ord.customer_phone || '').trim(),
      ...(email ? { email: String(email).trim() } : {}),
      order_id: ord.id || cleanOrderId,
      ticket: orderTicket,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || data.message || 'Could not submit your refund request.');
  }
  return {
    success: true,
    status: 'REFUND_REQUESTED',
    message: 'Your refund request has been sent to Zamdey Support for review.',
    ticket: data.ticket || null,
  };
}

export async function getRefundStatus(refundId) {
  const headers = await getAuthHeaders(false);
  const response = await fetchWithApiFallback(`/payments/refunds/${encodeURIComponent(refundId)}`, {
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(data.error || data.message || 'Could not check refund status.');
  }
  return data;
}
