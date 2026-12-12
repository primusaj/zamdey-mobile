import { Platform } from 'react-native';

const API_BASE =
  Platform.OS === 'web'
    ? '/api'
    : process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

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

export function detectProvider(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const msisdn = digits.startsWith('237') && digits.length === 12 ? digits : `237${digits}`;
  if (/^237(69|65[5-9])/.test(msisdn)) {
    return 'ORANGE_MOMO_CMR';
  }
  return 'MTN_MOMO_CMR';
}

export function formatPhoneDisplay(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const national = digits.startsWith('237') && digits.length === 12 ? digits.slice(3) : digits;
  if (national.length !== 9) return rawPhone;
  return `${national.slice(0, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`;
}

export async function initiatePayment({ phone, amount, orderId, provider }) {
  const validation = validateCameroonPhone(phone);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const response = await fetch(`${API_BASE}/payments/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phone: validation.msisdn,
      amount,
      orderId,
      provider: provider || detectProvider(validation.msisdn),
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Could not initiate Mobile Money payment.');
  }
  return data;
}

export async function getPaymentStatus(depositId, orderId = null) {
  const qs = orderId ? `?orderId=${encodeURIComponent(orderId)}` : '';
  const response = await fetch(`${API_BASE}/payments/status/${depositId}${qs}`);
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Could not verify payment status.');
  }
  return data;
}

export async function pollPaymentStatus(
  depositId,
  { orderId = null, onStatus, intervalMs = 1000, maxAttempts = 12 } = {},
) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const result = await getPaymentStatus(depositId, orderId);
    if (onStatus) onStatus(result);

    if (result.status === 'COMPLETED') {
      return { success: true, ...result };
    }
    if (result.status === 'FAILED' || result.status === 'REJECTED') {
      return {
        success: false,
        error: result.failureReason || 'Payment was declined or timed out.',
        ...result,
      };
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  return {
    success: false,
    status: 'TIMEOUT',
    error: 'Payment confirmation timed out. Please check your phone and retry.',
  };
}
