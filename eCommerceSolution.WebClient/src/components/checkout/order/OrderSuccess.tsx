import { useNavigate } from 'react-router-dom';
import { OrderResponse } from '../../../types/order.types';
import Button from '../../common/Button';

export interface OrderSuccessProps {
  order: OrderResponse;
}

export function OrderSuccess({ order }: OrderSuccessProps) {
  const navigate = useNavigate();

  const shortOrderId = order?.orderId
    ? `#${order.orderId.replace(/-/g, '').substring(0, 8).toUpperCase()}`
    : '#ORDER';

  const totalItemCount =
    order?.orderItems && order.orderItems.length > 0
      ? order.orderItems.reduce((sum, item) => sum + item.quantity, 0)
      : 1;

  const formattedAddress = [
    order?.shippingAddressLine1,
    order?.shippingAddressLine2,
    order?.landmark ? `Near ${order.landmark}` : null,
    order?.shippingCity,
    order?.shippingState
      ? `${order.shippingState} – ${order?.shippingPinCode || ''}`
      : order?.shippingPinCode,
  ]
    .filter(Boolean)
    .join(', ');

  const formattedPrice = Number(order?.totalPrice || 0).toLocaleString('en-IN');

  return (
    <div className="w-full max-w-xl mx-auto py-8 sm:py-12 px-4">
      <div className="text-center mb-8">
        <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
          <svg
            className="w-8 h-8"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12l2 2 4-4"
            />
          </svg>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Order placed!
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-2">
          Thanks for your order. We've received your order and will start processing it shortly.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 text-xs sm:text-sm divide-y divide-gray-100 mb-8">
        <div className="flex justify-between items-center py-3.5 first:pt-0">
          <span className="text-gray-500">Order ID</span>
          <span className="font-bold text-gray-900 tracking-wide">
            {shortOrderId}
          </span>
        </div>

        <div className="flex justify-between items-center py-3.5">
          <span className="text-gray-500">Items</span>
          <span className="font-semibold text-gray-900">
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        <div className="flex justify-between items-center py-3.5">
          <span className="text-gray-500">Total amount</span>
          <span className="font-bold text-base sm:text-lg text-gray-900">
            &#8377;{formattedPrice}
          </span>
        </div>

        <div className="py-3.5 last:pb-0">
          <span className="block text-gray-500 mb-1">Delivering to</span>
          <p className="font-bold text-gray-900 mb-0.5">
            {order?.shippingFullName || ''}
          </p>
          <p className="text-gray-600 text-xs sm:text-sm leading-relaxed">
            {formattedAddress}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Button
          variant="primary"
          onClick={() => navigate('/orders')}
          className="w-full sm:w-auto px-7 py-3 rounded-xl text-sm font-semibold shadow-sm"
        >
          <span>View my orders</span>
          <span>&rarr;</span>
        </Button>

        <Button
          variant="outline"
          onClick={() => navigate('/')}
          className="w-full sm:w-auto px-6 py-3 rounded-xl text-sm font-semibold"
        >
          Continue shopping
        </Button>
      </div>
    </div>
  );
}

export default OrderSuccess;
