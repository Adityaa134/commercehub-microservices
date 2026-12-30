export interface OrderItemAddRequest {
  productId: string;
  quantity: number;
}

export interface OrderAddRequest {
  addressId: string;
  orderItems: OrderItemAddRequest[];
}

export interface OrderItemResponse {
  productId: string;
  productName: string;
  productImageUrl?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface OrderResponse {
  orderId: string;
  userId: string;
  addressId: string;
  shippingFullName: string;
  shippingPhoneNumber: string;
  shippingAddressLine1: string;
  shippingAddressLine2?: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPinCode: string;
  landmark?: string | null;
  orderStatus?: string | null;
  orderDate: string;
  totalPrice: number;
  orderItems?: OrderItemResponse[] | null;
}

export interface AdminOrderResponse {
  orderId: string;
  orderDate: string;
  shippingFullName: string;
  shippingCity: string;
  totalItems: number;
  totalPrice: number;
  orderStatus: string;
}

export interface OrderQueryParameters {
  status?: string;
  timeFilter?: 'lastmonth' | '6months' | 'all';
}

export interface AdminOrderQueryParameters {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface OrderStatusUpdateRequest {
  orderStatus: string;
}

export interface OrderStatusBadgeInfo {
  status: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
  accentBorderClass: string;
}

export interface OrderStatusActionInfo {
  nextStatus: string | null;
  buttonLabel: string | null;
  helperText: string;
}

export const getOrderStatusLevel = (status?: string | null): number => {
  const s = (status || '').toLowerCase();
  if (s === 'delivered' || s === '3') return 4;
  if (s === 'shipped' || s === '2') return 3;
  if (s === 'confirmed' || s === '1') return 2;
  if (s === 'cancelled' || s === '4') return -1;
  return 1;
};

export const getOrderStatusBadge = (status?: string | null): OrderStatusBadgeInfo => {
  const s = (status || '').toLowerCase();
  if (s === 'confirmed' || s === '1') {
    return {
      status: 'Confirmed',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      dotClass: 'bg-blue-600',
      textClass: 'text-blue-700',
      accentBorderClass: 'border-l-blue-600',
    };
  }
  if (s === 'shipped' || s === '2') {
    return {
      status: 'Shipped',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotClass: 'bg-amber-500',
      textClass: 'text-amber-800',
      accentBorderClass: 'border-l-amber-500',
    };
  }
  if (s === 'delivered' || s === '3') {
    return {
      status: 'Delivered',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dotClass: 'bg-emerald-500',
      textClass: 'text-emerald-700',
      accentBorderClass: 'border-l-emerald-600',
    };
  }
  if (s === 'cancelled' || s === '4') {
    return {
      status: 'Cancelled',
      badgeClass: 'bg-red-50 text-red-700 border-red-200',
      dotClass: 'bg-red-500',
      textClass: 'text-red-700',
      accentBorderClass: 'border-l-red-600',
    };
  }
  return {
    status: 'Pending',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-600',
    textClass: 'text-blue-700',
    accentBorderClass: 'border-l-blue-600',
  };
};

export const getNextOrderStatusAction = (status?: string | null): OrderStatusActionInfo => {
  const level = getOrderStatusLevel(status);
  if (level === 1) {
    return {
      nextStatus: 'Confirmed',
      buttonLabel: 'Confirm',
      helperText: 'Order is pending confirmation. Confirm it to start processing.',
    };
  }
  if (level === 2) {
    return {
      nextStatus: 'Shipped',
      buttonLabel: 'Mark as shipped',
      helperText: 'Confirmed. Mark it as shipped once it has been handed over for delivery.',
    };
  }
  if (level === 3) {
    return {
      nextStatus: 'Delivered',
      buttonLabel: 'Mark as delivered',
      helperText: 'Shipped and on the way. Mark it as delivered once completed.',
    };
  }
  if (level === 4) {
    return {
      nextStatus: null,
      buttonLabel: null,
      helperText: 'Delivered to the customer. There is nothing more to do for this order.',
    };
  }
  return {
    nextStatus: null,
    buttonLabel: null,
    helperText: 'This order has been cancelled and its status cannot be changed.',
  };
};

export const formatOrderId = (orderId: string): string => {
  if (!orderId) return '';
  return orderId.replace(/-/g, '').substring(0, 8).toUpperCase();
};

export const formatOrderDate = (
  dateStr: string,
  includeTime: boolean = false
): string => {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    if (includeTime) {
      return d.toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    }
    return d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};
