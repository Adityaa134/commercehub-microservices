import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import orderService from '../../services/orderService';
import {
  OrderResponse,
  formatOrderDate,
  formatOrderId,
  getNextOrderStatusAction,
  getOrderStatusBadge,
} from '../../types/order.types';
import Button from '../common/Button';
import Spinner from '../common/Spinner';

function ItemThumbnail({ src, name }: { src?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="w-12 h-12 rounded-xl bg-[#F0EEE7] border border-[#E9E6DD]/70 overflow-hidden flex-shrink-0 flex items-center justify-center text-[#3355FF] font-bold text-sm">
      {!failed && src ? (
        <img
          src={src}
          alt={name}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{name[0]?.toUpperCase() || 'P'}</span>
      )}
    </div>
  );
}

export function AdminOrderDetails() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) {
      setLoadError('Order not found.');
      setIsLoading(false);
      return;
    }

    const fetchOrder = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const data = await orderService.getOrderByIdAdmin(orderId);
        setOrder(data);
      } catch (err: any) {
        setLoadError(err?.response?.data?.message || 'Failed to load order details.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrder();
  }, [orderId]);

  const handleStatusUpdate = async (nextStatus: string) => {
    if (!order || isUpdatingStatus) return;

    setUpdateError(null);
    setIsUpdatingStatus(true);
    try {
      const updatedOrder = await orderService.updateOrderStatus(order.orderId, {
        orderStatus: nextStatus,
      });
      setOrder(updatedOrder);
    } catch (err: any) {
      setUpdateError(err?.response?.data?.message || 'Failed to update order status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-[#83887B]">
        <Spinner size="lg" className="text-[#3355FF]" />
        <p className="text-sm font-medium m-0">Loading order details...</p>
      </div>
    );
  }

  if (loadError || !order) {
    return (
      <div className="bg-white border border-[#E9E6DD] rounded-2xl p-8 text-center max-w-lg mx-auto">
        <p className="text-base font-semibold text-[#16181C] mb-1.5">
          {loadError || 'Order not found.'}
        </p>
        <p className="text-sm text-[#83887B] mb-5">Go back to the orders list and try again.</p>
        <Button type="button" variant="outline" onClick={() => navigate('/admin/orders')}>
          Back to orders
        </Button>
      </div>
    );
  }

  const items = order.orderItems || [];
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const statusBadge = getOrderStatusBadge(order.orderStatus);
  const nextAction = getNextOrderStatusAction(order.orderStatus);

  const formattedAddress = [
    order.shippingAddressLine1,
    order.shippingAddressLine2,
    order.landmark ? `Near ${order.landmark}` : null,
    order.shippingCity,
    order.shippingState
      ? `${order.shippingState} – ${order.shippingPinCode || ''}`
      : order.shippingPinCode,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F5E5A] hover:text-[#16181C] transition-colors mb-3"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          <span>Orders</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[28px] font-bold text-[#16181C] tracking-tight m-0">
              Order #{formatOrderId(order.orderId)}
            </h1>
            <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
              Placed on {formatOrderDate(order.orderDate, true)}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border self-start sm:self-auto ${statusBadge.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
            <span>{statusBadge.status}</span>
          </span>
        </div>
      </div>

      {updateError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium">
          {updateError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <section
            className={`bg-white border border-[#E9E6DD] border-l-4 ${statusBadge.accentBorderClass} rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4`}
          >
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#83887B] uppercase m-0">
                Status
              </p>
              <h2 className="text-lg font-bold text-[#16181C] mt-1 m-0">
                {statusBadge.status}
              </h2>
              <p className="text-xs sm:text-sm text-[#5F5E5A] mt-1 m-0">
                {nextAction.helperText}
              </p>
            </div>

            {nextAction.nextStatus && nextAction.buttonLabel && (
              <Button
                type="button"
                variant="primary"
                isLoading={isUpdatingStatus}
                disabled={isUpdatingStatus}
                onClick={() => handleStatusUpdate(nextAction.nextStatus!)}
                className="bg-[#3355FF] hover:bg-[#2544DD] text-white rounded-xl px-5 py-2.5 text-sm font-semibold flex-shrink-0"
              >
                {nextAction.buttonLabel}
              </Button>
            )}
          </section>

          <section className="bg-white border border-[#E9E6DD] rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-4 sm:px-6 border-b border-[#E9E6DD]">
              <h2 className="text-base font-bold text-[#16181C] m-0">
                Items ({totalItems})
              </h2>
            </div>

            <div className="divide-y divide-[#E9E6DD]">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="px-5 py-4 sm:px-6 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ItemThumbnail src={item.productImageUrl} name={item.productName} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#16181C] truncate m-0">
                        {item.productName}
                      </p>
                      <p className="text-xs text-[#83887B] mt-0.5 m-0">
                        Qty {item.quantity} &times; {'₹' + item.unitPrice.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <span className="text-sm font-bold text-[#16181C] whitespace-nowrap">
                    {'₹' + item.totalPrice.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-[#E9E6DD] bg-[#FAF9F5]/50 px-5 py-4 sm:px-6 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-[#5F5E5A]">
                <span>Subtotal</span>
                <span className="font-medium text-[#16181C]">
                  {'₹' + order.totalPrice.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#5F5E5A]">
                <span>Delivery charge</span>
                <span className="font-semibold text-emerald-600">Free</span>
              </div>
              <div className="border-t border-[#E9E6DD] pt-3 flex items-center justify-between">
                <span className="font-bold text-[#16181C]">Order total</span>
                <span className="text-lg font-bold text-[#16181C]">
                  {'₹' + order.totalPrice.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm">
            <h2 className="text-base font-bold text-[#16181C] m-0">Customer</h2>
            <p className="text-sm font-semibold text-[#16181C] m-0">
              {order.shippingFullName}
            </p>
            <div className="flex items-center gap-2 text-sm font-medium text-[#3355FF]">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                />
              </svg>
              <span>{order.shippingPhoneNumber}</span>
            </div>
          </section>

          <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-2.5 shadow-sm">
            <h2 className="text-base font-bold text-[#16181C] m-0">Delivery address</h2>
            <p className="text-sm font-semibold text-[#16181C] m-0">
              {order.shippingFullName}
            </p>
            <p className="text-sm text-[#5F5E5A] leading-relaxed m-0">
              {formattedAddress}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export default AdminOrderDetails;
