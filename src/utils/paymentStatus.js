import { THEME } from '../constants/theme';

const STATUS_MAP = {
  PAID: {
    key: 'PAID',
    label: 'Paid',
    shortLabel: 'Paid',
    color: THEME.colors.primaryDark,
    bg: THEME.colors.primarySoft,
    isPaid: true,
    canRefund: true,
  },
  IN_ESCROW: {
    key: 'IN_ESCROW',
    label: 'Paid (Secured)',
    shortLabel: 'Paid',
    color: THEME.colors.primaryDark,
    bg: THEME.colors.primarySoft,
    isPaid: true,
    canRefund: true,
  },
  COMPLETED: {
    key: 'COMPLETED',
    label: 'Paid',
    shortLabel: 'Paid',
    color: THEME.colors.primaryDark,
    bg: THEME.colors.primarySoft,
    isPaid: true,
    canRefund: true,
  },
  REFUND_PENDING: {
    key: 'REFUND_PENDING',
    label: 'Refund pending',
    shortLabel: 'Refund pending',
    color: THEME.colors.warning,
    bg: THEME.colors.warningSoft || '#FFF7ED',
    isPaid: true,
    isRefundPending: true,
    canRefund: false,
  },
  REFUND_REQUESTED: {
    key: 'REFUND_REQUESTED',
    label: 'Refund requested',
    shortLabel: 'Refund requested',
    color: THEME.colors.warning,
    bg: THEME.colors.warningSoft || '#FFF7ED',
    isPaid: true,
    isRefundPending: true,
    canRefund: false,
  },
  PARTIALLY_REFUNDED: {
    key: 'PARTIALLY_REFUNDED',
    label: 'Partially refunded',
    shortLabel: 'Part refunded',
    color: THEME.colors.info || '#0369A1',
    bg: THEME.colors.infoSoft || '#E0F2FE',
    isPaid: true,
    isRefunded: true,
    canRefund: true,
  },
  REFUNDED: {
    key: 'REFUNDED',
    label: 'Refunded',
    shortLabel: 'Refunded',
    color: THEME.colors.info || '#0369A1',
    bg: THEME.colors.infoSoft || '#E0F2FE',
    isPaid: false,
    isRefunded: true,
    canRefund: false,
  },
  FAILED: {
    key: 'FAILED',
    label: 'Payment failed',
    shortLabel: 'Failed',
    color: THEME.colors.danger,
    bg: THEME.colors.dangerSoft,
    isPaid: false,
    canRefund: false,
  },
  REJECTED: {
    key: 'REJECTED',
    label: 'Payment declined',
    shortLabel: 'Declined',
    color: THEME.colors.danger,
    bg: THEME.colors.dangerSoft,
    isPaid: false,
    canRefund: false,
  },
  CANCELLED: {
    key: 'CANCELLED',
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    color: THEME.colors.danger,
    bg: THEME.colors.dangerSoft,
    isPaid: false,
    canRefund: false,
  },
  AWAITING_PAYMENT: {
    key: 'AWAITING_PAYMENT',
    label: 'Awaiting payment',
    shortLabel: 'Pending',
    color: THEME.colors.warning,
    bg: THEME.colors.warningSoft || '#FFF7ED',
    isPaid: false,
    canRefund: false,
  },
  PENDING: {
    key: 'PENDING',
    label: 'Payment pending',
    shortLabel: 'Pending',
    color: THEME.colors.warning,
    bg: THEME.colors.warningSoft || '#FFF7ED',
    isPaid: false,
    canRefund: false,
  },
  CASH_DUE: {
    key: 'CASH_DUE',
    label: 'Cash due',
    shortLabel: 'Cash due',
    color: THEME.colors.warning,
    bg: THEME.colors.warningSoft || '#FFF7ED',
    isPaid: false,
    isCash: true,
    canRefund: false,
  },
};

export function normalizePaymentStatus(orderOrStatus) {
  if (!orderOrStatus) return 'CASH_DUE';
  if (typeof orderOrStatus === 'string') {
    return orderOrStatus.trim().toUpperCase();
  }
  const refundStatus = String(orderOrStatus.refund_status || '').trim().toUpperCase();
  if (refundStatus === 'REFUNDED' || refundStatus === 'COMPLETED') return 'REFUNDED';
  if (refundStatus === 'PARTIALLY_REFUNDED') return 'PARTIALLY_REFUNDED';
  if (
    refundStatus === 'PENDING' ||
    refundStatus === 'SUBMITTED' ||
    refundStatus === 'ACCEPTED' ||
    refundStatus === 'REFUND_PENDING' ||
    refundStatus === 'REQUESTED' ||
    refundStatus === 'REFUND_REQUESTED'
  ) {
    return 'REFUND_PENDING';
  }
  const raw = String(orderOrStatus.payment_status || '').trim().toUpperCase();
  if (raw && STATUS_MAP[raw]) return raw;
  const method = String(orderOrStatus.payment_method || '').trim().toUpperCase();
  if (method === 'CASH_ON_DELIVERY' || method === 'CASH') return 'CASH_DUE';
  if (String(orderOrStatus.status || '').toUpperCase() === 'CANCELLED') return 'CANCELLED';
  return raw || 'AWAITING_PAYMENT';
}

export function getPaymentStatusMeta(orderOrStatus) {
  const key = normalizePaymentStatus(orderOrStatus);
  return (
    STATUS_MAP[key] || {
      key,
      label: key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
      shortLabel: key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
      color: THEME.colors.inkMuted,
      bg: THEME.colors.surfaceSubtle,
      isPaid: false,
      canRefund: false,
    }
  );
}

export function getPaymentMethodLabel(paymentMethod, paymentStatus) {
  const m = String(paymentMethod || '').trim().toUpperCase();
  if (m === 'CASH_ON_DELIVERY' || m === 'CASH') return 'Cash on Delivery';
  if (m.includes('ORANGE')) return 'Orange Money';
  if (m.includes('MTN') || m.includes('MOMO') || m.includes('PAWAPAY')) return 'MTN Mobile Money';
  if (normalizePaymentStatus(paymentStatus) === 'CASH_DUE') return 'Cash on Delivery';
  return paymentMethod ? String(paymentMethod).replace(/_/g, ' ') : 'MTN Mobile Money';
}
