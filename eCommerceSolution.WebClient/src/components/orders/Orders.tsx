import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  OrderResponse,
  getOrderStatusBadge,
  formatOrderDate,
} from '../../types/order.types';
import orderService from '../../services/orderService';
import { addItem } from '../../store/slices/cartSlice';
import Button from '../common/Button';
import OrdersSkeleton from './OrdersSkeleton';

export function Orders() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<{
    pending: boolean;
    delivered: boolean;
    cancelled: boolean;
  }>({
    pending: false,
    delivered: false,
    cancelled: false,
  });
  const [timeFilter, setTimeFilter] = useState<'lastmonth' | '6months' | 'all'>('lastmonth');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const getSelectedStatusParam = () => {
    const selected: string[] = [];
    if (statusFilter.pending) selected.push('pending');
    if (statusFilter.delivered) selected.push('delivered');
    if (statusFilter.cancelled) selected.push('cancelled');
    return selected.length > 0 ? selected.join(',') : undefined;
  };

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setIsLoading(true);
        const data = await orderService.getUserOrders({
          timeFilter,
          status: getSelectedStatusParam(),
        });
        setOrders(data || []);
      } catch {
        setOrders([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrders();
  }, [timeFilter, statusFilter]);

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const handleBuyAgain = (order: OrderResponse) => {
    if (!order.orderItems || order.orderItems.length === 0) return;
    for (const item of order.orderItems) {
      dispatch(
        addItem({
          productId: item.productId,
          productName: item.productName,
          productImagePath: item.productImageUrl || null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice || item.unitPrice * item.quantity,
        })
      );
    }
    navigate('/cart');
  };

  const formatOrderId = (orderId: string) => {
    if (!orderId) return '';
    return orderId.replace(/-/g, '').substring(0, 8).toUpperCase();
  };

  if (isLoading) {
    return <OrdersSkeleton />;
  }

  return (
    <div className="min-h-screen bg-gray-50/60 py-8 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-7">
          My orders
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 sticky top-6">
              <h2 className="text-base font-bold text-gray-900 mb-5">
                Filters
              </h2>

              <div className="mb-6">
                <span className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3.5">
                  ORDER STATUS
                </span>
                <div className="space-y-3">
                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={statusFilter.pending}
                      onChange={(e) =>
                        setStatusFilter((prev) => ({
                          ...prev,
                          pending: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Pending</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={statusFilter.delivered}
                      onChange={(e) =>
                        setStatusFilter((prev) => ({
                          ...prev,
                          delivered: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Delivered</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={statusFilter.cancelled}
                      onChange={(e) =>
                        setStatusFilter((prev) => ({
                          ...prev,
                          cancelled: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Cancelled</span>
                  </label>
                </div>
              </div>

              <div>
                <span className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3.5">
                  ORDER TIME
                </span>
                <div className="space-y-3">
                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="radio"
                      name="timeFilter"
                      value="lastmonth"
                      checked={timeFilter === 'lastmonth'}
                      onChange={() => setTimeFilter('lastmonth')}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Last month</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="radio"
                      name="timeFilter"
                      value="6months"
                      checked={timeFilter === '6months'}
                      onChange={() => setTimeFilter('6months')}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Last 6 months</span>
                  </label>

                  <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
                    <input
                      type="radio"
                      name="timeFilter"
                      value="all"
                      checked={timeFilter === 'all'}
                      onChange={() => setTimeFilter('all')}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <span>All time</span>
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-9">
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-14 text-center">
                <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <svg
                    className="w-8 h-8"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.8}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                    />
                  </svg>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-1.5">
                  No orders yet
                </h2>
                <p className="text-sm text-gray-500 max-w-sm mx-auto mb-6">
                  When you place an order it will show up here so you can track it.
                </p>
                <Button
                  variant="primary"
                  onClick={() => navigate('/')}
                  className="px-7 py-3 rounded-xl text-sm font-semibold shadow-sm"
                >
                  Start shopping
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="text-sm font-semibold text-gray-600">
                  {orders.length} {orders.length === 1 ? 'order' : 'orders'}
                </div>

                {orders.map((order) => {
                  const statusBadge = getOrderStatusBadge(order.orderStatus);
                  const items = order.orderItems || [];

                  return (
                    <div
                      key={order.orderId}
                      className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden transition-shadow hover:shadow-md"
                    >
                      <div className="bg-gray-50/70 border-b border-gray-100 px-6 py-4 sm:px-7 sm:py-4.5 flex flex-wrap items-center justify-between gap-4 text-sm">
                        <div className="flex items-center gap-8 sm:gap-10 flex-wrap">
                          <div>
                            <span className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                              ORDER PLACED
                            </span>
                            <span className="font-semibold text-gray-800 text-sm">
                              {formatOrderDate(order.orderDate)}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                              TOTAL
                            </span>
                            <span className="font-bold text-gray-900 text-sm">
                              &#8377;{Number(order.totalPrice || 0).toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div>
                            <span className="block text-[11px] font-semibold text-gray-400 uppercase tracking-wide">
                              SHIP TO
                            </span>
                            <span className="font-semibold text-gray-800 text-sm">
                              {order.shippingFullName || 'User'}
                            </span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <span className="text-xs sm:text-sm text-gray-500 font-medium">
                            ORDER #{formatOrderId(order.orderId)}
                          </span>
                        </div>
                      </div>

                      <div className="p-6 sm:p-7">
                        <div className="flex items-center gap-2.5 mb-5">
                          <span className={`w-2.5 h-2.5 rounded-full ${statusBadge.dotClass}`} />
                          <span className={`text-sm font-semibold ${statusBadge.textClass}`}>
                            {statusBadge.status}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                          <div className="space-y-4 flex-1 min-w-0">
                            {items.map((item) => {
                              const hasImage =
                                item.productImageUrl && !failedImages[item.productId];

                              return (
                                <div
                                  key={item.productId}
                                  className="flex items-center gap-4"
                                >
                                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gray-100 border border-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                    {hasImage ? (
                                      <img
                                        src={item.productImageUrl!}
                                        alt={item.productName}
                                        onError={() => handleImageError(item.productId)}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <span className="font-bold text-blue-600 text-base">
                                        {item.productName?.charAt(0)?.toUpperCase() || 'P'}
                                      </span>
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <h3 className="text-sm sm:text-base font-semibold text-gray-900 truncate">
                                      {item.productName}
                                    </h3>
                                    <p className="text-xs sm:text-sm text-gray-500 mt-1">
                                      Qty {item.quantity} &middot; &#8377;
                                      {Number(item.unitPrice || 0).toLocaleString('en-IN')}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-row sm:flex-col gap-3 flex-shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-gray-100 sm:w-48">
                            <Button
                              variant="primary"
                              onClick={() => navigate(`/orders/${order.orderId}`)}
                              className="flex-1 sm:flex-initial w-full py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold shadow-sm"
                            >
                              View order details
                            </Button>

                            <Button
                              variant="outline"
                              onClick={() => handleBuyAgain(order)}
                              className="flex-1 sm:flex-initial w-full py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold"
                            >
                              Buy it again
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Orders;
