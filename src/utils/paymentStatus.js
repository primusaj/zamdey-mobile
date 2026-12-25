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

export const NEXT_STEPS = {
  PAY_ORDER: 'PAY_ORDER',
  CONFIRM_MOMO_PIN: 'CONFIRM_MOMO_PIN',
  RETRY_PAYMENT: 'RETRY_PAYMENT',
  WAIT_FOR_KITCHEN: 'WAIT_FOR_KITCHEN',
  KITCHEN_PREPARING: 'KITCHEN_PREPARING',
  FINDING_RIDER: 'FINDING_RIDER',
  RIDER_TO_KITCHEN: 'RIDER_TO_KITCHEN',
  RIDER_ON_THE_WAY: 'RIDER_ON_THE_WAY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

export const PAID_NEXT_STEPS = new Set([
  NEXT_STEPS.WAIT_FOR_KITCHEN,
  NEXT_STEPS.KITCHEN_PREPARING,
  NEXT_STEPS.FINDING_RIDER,
  NEXT_STEPS.RIDER_TO_KITCHEN,
  NEXT_STEPS.RIDER_ON_THE_WAY,
  NEXT_STEPS.DELIVERED,
]);

export const RIDER_NEXT_STEPS = new Set([
  NEXT_STEPS.RIDER_TO_KITCHEN,
  NEXT_STEPS.RIDER_ON_THE_WAY,
]);

export const UNPAID_NEXT_STEPS = new Set([
  NEXT_STEPS.PAY_ORDER,
  NEXT_STEPS.CONFIRM_MOMO_PIN,
  NEXT_STEPS.RETRY_PAYMENT,
]);

export function normalizeNextStep(rawStep) {
  const clean = String(rawStep || '').trim().toUpperCase();
  if (!clean) return null;
  return NEXT_STEPS[clean] ? clean : null;
}

export function resolveOrderNextStep(order, explicitNextStep = null) {
  const fromExplicit = normalizeNextStep(explicitNextStep);
  if (fromExplicit) return fromExplicit;
  const fromOrder = normalizeNextStep(order?.next_step);
  if (fromOrder) return fromOrder;
  if (!order) return NEXT_STEPS.PAY_ORDER;

  const status = String(order.status || '').trim().toUpperCase();
  if (status === 'CANCELLED') return NEXT_STEPS.CANCELLED;
  if (status === 'DELIVERED') return NEXT_STEPS.DELIVERED;

  const payMeta = getPaymentStatusMeta(order);
  const payStatus = String(order.payment_status || '').trim().toUpperCase();

  if (!payMeta.isPaid) {
    if (payStatus === 'FAILED' || payStatus === 'REJECTED') {
      return NEXT_STEPS.RETRY_PAYMENT;
    }
    if (order.deposit_id || order.depositId || payStatus === 'PENDING') {
      return NEXT_STEPS.CONFIRM_MOMO_PIN;
    }
    return NEXT_STEPS.PAY_ORDER;
  }

  if (status === 'ON_THE_WAY' || status === 'OUT_FOR_DELIVERY') return NEXT_STEPS.RIDER_ON_THE_WAY;
  if (status === 'RIDER_ASSIGNED' || status === 'ACCEPTED_BY_RIDER' || status === 'PICKED_UP') {
    return NEXT_STEPS.RIDER_TO_KITCHEN;
  }
  if (status === 'READY_FOR_PICKUP' || status === 'READY') return NEXT_STEPS.FINDING_RIDER;
  if (status === 'PREPARING') return NEXT_STEPS.KITCHEN_PREPARING;
  return NEXT_STEPS.WAIT_FOR_KITCHEN;
}

export function isOrderPaidByNextStep(nextStep, order = null) {
  const step = normalizeNextStep(nextStep);
  if (step && PAID_NEXT_STEPS.has(step)) return true;
  if (step && UNPAID_NEXT_STEPS.has(step)) return false;
  return Boolean(order && getPaymentStatusMeta(order).isPaid);
}

export function formatPrepTime(prepTime) {
  if (prepTime === null || prepTime === undefined) return null;
  const raw = String(prepTime).trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return `${raw} min`;
  return raw;
}

export function getNextStepProgressIndex(nextStep) {
  switch (normalizeNextStep(nextStep)) {
    case NEXT_STEPS.WAIT_FOR_KITCHEN:
      return 1;
    case NEXT_STEPS.KITCHEN_PREPARING:
      return 2;
    case NEXT_STEPS.FINDING_RIDER:
      return 3;
    case NEXT_STEPS.RIDER_TO_KITCHEN:
      return 4;
    case NEXT_STEPS.RIDER_ON_THE_WAY:
      return 5;
    case NEXT_STEPS.DELIVERED:
      return 6;
    default:
      return 0;
  }
}

export function getNextStepCopy(nextStep, { prepTime = null, isPickup = false, failureMessage = null } = {}) {
  const step = normalizeNextStep(nextStep);
  const prepLabel = formatPrepTime(prepTime);

  switch (step) {
    case NEXT_STEPS.PAY_ORDER:
      return {
        title: 'Complete payment',
        message: 'Pay with MTN Mobile Money to send this order to the kitchen.',
        icon: 'cellphone',
      };
    case NEXT_STEPS.CONFIRM_MOMO_PIN:
      return {
        title: 'Confirm MoMo PIN',
        message: 'Check your phone and enter your Mobile Money PIN',
        icon: 'lock',
      };
    case NEXT_STEPS.RETRY_PAYMENT:
      return {
        title: 'Payment not completed',
        message: failureMessage || 'Mobile Money payment failed. Tap Retry Payment to try again.',
        icon: 'alert-circle-outline',
      };
    case NEXT_STEPS.WAIT_FOR_KITCHEN:
      return {
        title: 'Payment received',
        message: prepLabel
          ? `Payment received — waiting for the kitchen to confirm (${prepLabel})`
          : 'Payment received — waiting for the kitchen to confirm',
        icon: 'clock-outline',
      };
    case NEXT_STEPS.KITCHEN_PREPARING:
      return {
        title: 'Preparing your meal',
        message: prepLabel
          ? `Kitchen is preparing your order (${prepLabel})`
          : 'Kitchen is preparing your order',
        icon: 'chef-hat',
      };
    case NEXT_STEPS.FINDING_RIDER:
      return {
        title: isPickup ? 'Ready for pick up' : 'Food ready',
        message: isPickup ? 'Your meal is ready for pick up at the kitchen' : 'Food ready — finding a rider',
        icon: isPickup ? 'store' : 'radar',
      };
    case NEXT_STEPS.RIDER_TO_KITCHEN:
      return {
        title: 'Rider heading to kitchen',
        message: 'A rider is heading to pick up your meal',
        icon: 'account-tie',
      };
    case NEXT_STEPS.RIDER_ON_THE_WAY:
      return {
        title: 'Rider on the way',
        message: 'Your rider is on the way with your order',
        icon: 'moped',
      };
    case NEXT_STEPS.DELIVERED:
      return {
        title: 'Order delivered',
        message: 'Your order has been delivered. Enjoy your meal!',
        icon: 'check-circle',
      };
    case NEXT_STEPS.CANCELLED:
      return {
        title: 'Order cancelled',
        message: 'This order has been cancelled.',
        icon: 'close-circle-outline',
      };
    default:
      return {
        title: 'Awaiting payment',
        message: 'Pay with MTN Mobile Money to send this order to the kitchen.',
        icon: 'clock-outline',
      };
  }
}

