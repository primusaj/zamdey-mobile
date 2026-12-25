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
  const record = data.data && typeof data.data === 'object' ? data.data : data;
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

export async function initiatePayment({ phone, amount, orderId, provider, forceNew = false }) {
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

  const momoProvider = String(provider || 'MTN').toUpperCase().includes('ORANGE') ? 'ORANGE' : 'MTN';
  const headers = await getAuthHeaders(true);

  // Use snake_case fields matching api.zamdey.com/api/payments/initiate directly on mobile
  // and accepted identically by server.ts on web.
  const response = await fetchWithApiFallback('/payments/initiate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      order_id: cleanOrderId,
      phone_number: validation.national,
      momo_provider: momoProvider,
      amount: numericAmount,
      ...(Platform.OS === 'web' && forceNew ? { forceNew: true } : {}),
    }),
  });

  const data = await response.json().catch(() => ({}));
  const nested = data?.data && typeof data.data === 'object' ? data.data : {};
  const depositId = data.depositId || data.deposit_id || nested.depositId || nested.deposit_id || null;
  const status = normalizeStatus(data.status || nested.status || 'ACCEPTED');

  if (!response.ok || data.success === false || status === 'REJECTED' || status === 'FAILED' || !depositId) {
    throw new Error(extractFailureReason(data) || 'Could not initiate Mobile Money payment.');
  }

  return {
    ...data,
    success: true,
    depositId: String(depositId),
    status,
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
  if (!response.ok || data.success === false) {
    const err = new Error(extractFailureReason(data) || 'Could not verify payment status.');
    err.status = response.status;
    throw err;
  }
  const nested = data?.data && typeof data.data === 'object' ? data.data : {};
  return {
    ...data,
    success: true,
    depositId: cleanDepositId,
    status: normalizeStatus(data.status || nested.status || 'PENDING'),
    failureReason: extractFailureReason(data),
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
    if (!ord) return null;
    const payStatus = String(ord.payment_status || '').toUpperCase();
    if (SUCCESS_STATUSES.has(payStatus)) {
      return { success: true, status: 'COMPLETED', order: ord };
    }
    if (String(ord.status || '').toUpperCase() === 'CANCELLED' || FAILURE_STATUSES.has(payStatus)) {
      return {
        success: false,
        status: 'FAILED',
        failureReason: 'Mobile Money transaction failed or was cancelled.',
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
    intervalMs = 2500,
    maxAttempts = 36,
    shouldStop,
  } = {},
) {
  let consecutiveErrors = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (shouldStop?.()) {
      return {
        success: false,
        status: 'CANCELLED_BY_CLIENT',
        error: 'Payment check paused. Tap "Check status" to verify if your payment went through.',
      };
    }

    try {
      const result = await getPaymentStatus(depositId, orderId);
      consecutiveErrors = 0;
      if (onStatus) onStatus(result, attempt);

      if (SUCCESS_STATUSES.has(result.status)) {
        return { success: true, ...result, status: 'COMPLETED' };
      }
      if (FAILURE_STATUSES.has(result.status)) {
        return {
          success: false,
          error: result.failureReason || 'Payment was declined or cancelled.',
          ...result,
        };
      }
    } catch (err) {
      consecutiveErrors += 1;
      if (err?.status === 400) {
        return {
          success: false,
          status: 'FAILED',
          error: err.message || 'Invalid payment reference.',
        };
      }
      // On mobile (or temporary 404 indexing lag), cross-check the order record directly
      if (orderId && (err?.status === 404 || consecutiveErrors >= 2)) {
        const orderCheck = await checkOrderPaymentStatusFallback(orderId);
        if (orderCheck?.status === 'COMPLETED') {
          return { success: true, depositId, status: 'COMPLETED' };
        }
        if (orderCheck?.status === 'FAILED') {
          return {
            success: false,
            depositId,
            status: 'FAILED',
            error: orderCheck.failureReason,
          };
        }
      }
      if (consecutiveErrors >= 5) {
        return {
          success: false,
          status: 'TIMEOUT',
          error:
            'We lost connection while confirming your payment. Do not pay again until you check the status below.',
        };
      }
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return {
    success: false,
    status: 'TIMEOUT',
    error:
      'Still waiting for MTN MoMo confirmation. If you already entered your PIN, tap "Check status" before retrying.',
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
