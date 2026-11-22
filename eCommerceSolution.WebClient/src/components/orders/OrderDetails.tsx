import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  OrderResponse,
  getOrderStatusBadge,
  getOrderStatusLevel,
  formatOrderDate,
} from '../../types/order.types';
import orderService from '../../services/orderService';
import { addItem } from '../../store/slices/cartSlice';
import Button from '../common/Button';
import Spinner from '../common/Spinner';
import CheckoutSummary from '../checkout/summary/CheckoutSummary';
import OrderDetailsSkeleton from './OrderDetailsSkeleton';

export function OrderDetails() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const fetchOrder = async () => {
      if (!orderId) {
        setIsLoading(false);
        setErrorMessage('Order not found.');
        return;
      }

      try {
        setIsLoading(true);
        setErrorMessage(null);
        const data = await orderService.getOrderById(orderId);
        setOrder(data);
      } catch {
        setErrorMessage('Failed to load order details. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchOrder();
  }, [orderId]);

  const handleImageError = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  const handleConfirmCancel = async () => {
    if (!order || isCancelling) return;

    try {
      setIsCancelling(true);
      setCancelError(null);
      const updatedOrder = await orderService.cancelOrder(order.orderId);
      setOrder(updatedOrder);
      setIsCancelModalOpen(false);
    } catch (err: any) {
      setCancelError(
        err?.response?.data?.message || 'Failed to cancel order. Please try again.'
      );
    } finally {
      setIsCancelling(false);
    }
  };

  const handleBuyAgain = () => {
    if (!order?.orderItems || order.orderItems.length === 0) return;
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

  const formatOrderId = (id: string) => {
    if (!id) return '';
    return id.replace(/-/g, '').substring(0, 8).toUpperCase();
  };

  if (isLoading) {
    return <OrderDetailsSkeleton />;
  }

  if (errorMessage || !order) {
    return (
      <div className="min-h-screen bg-gray-50/60 py-14 px-4">
        <div className="max-w-md mx-auto bg-white rounded-3xl border border-gray-100 shadow-sm p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            {errorMessage || 'Order not found'}
          </h2>
          <Button
            variant="primary"
            onClick={() => navigate('/orders')}
            className="px-6 py-3 rounded-xl text-sm font-semibold mt-3"
          >
            Back to my orders
          </Button>
        </div>
      </div>
    );
  }

  const items = order.orderItems || [];
  const totalItemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const statusBadge = getOrderStatusBadge(order.orderStatus);
  const currentLevel = getOrderStatusLevel(order.orderStatus);
  const isCancelled = currentLevel === -1;
  const canCancel = currentLevel === 1 || currentLevel === 2;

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

  const steps = [
    { level: 1, title: 'Pending' },
    { level: 2, title: 'Confirmed' },
    { level: 3, title: 'Shipped' },
    { level: 4, title: 'Delivered' },
  ];

  return (
    <div className="min-h-screen bg-gray-50/60 py-8 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        <div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition-colors mb-4"
          >
            <span>&larr;</span>
            <span>My orders</span>
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <div className="flex items-center gap-3.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                  Order #{formatOrderId(order.orderId)}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusBadge.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                  <span>{statusBadge.status}</span>
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1.5">
                Placed on {formatOrderDate(order.orderDate, true)} &middot; {totalItemCount}{' '}
                {totalItemCount === 1 ? 'item' : 'items'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              {canCancel && (
                <Button
                  variant="outline"
                  onClick={() => setIsCancelModalOpen(true)}
                  className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold text-red-600 border border-red-200 hover:bg-red-50 hover:border-red-300"
                >
                  Cancel order
                </Button>
              )}

              <Button
                variant="primary"
                onClick={handleBuyAgain}
                className="px-6 py-2.5 sm:px-7 sm:py-3 rounded-xl text-xs sm:text-sm font-semibold shadow-sm"
              >
                Buy again
              </Button>
            </div>
          </div>
        </div>

        {cancelError && (
          <div className="p-4 text-sm rounded-xl bg-red-50 text-red-700 border border-red-100 flex items-center justify-between">
            <span>{cancelError}</span>
            <button
              type="button"
              onClick={() => setCancelError(null)}
              className="text-red-500 font-bold ml-3"
            >
              &times;
            </button>
          </div>
        )}

        {isCancelled ? (
          <div className="bg-red-50/70 border border-red-200/80 rounded-2xl p-6 sm:p-7 flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-red-900">
                This order was cancelled
              </h2>
              <p className="text-xs sm:text-sm text-red-700 mt-1">
                Cancelled on {formatOrderDate(order.orderDate, true)}
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-gray-800 mb-8">
              <span className={`w-2.5 h-2.5 rounded-full ${statusBadge.dotClass}`} />
              <span>Status: {statusBadge.status}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 relative">
              {steps.map((st, index) => {
                const isCompleted = currentLevel > st.level || currentLevel === 4;
                const isCurrent = currentLevel === st.level && currentLevel !== 4;

                return (
                  <div key={st.level} className="relative flex flex-col items-center text-center">
                    {index < steps.length - 1 && (
                      <div
                        className={`hidden sm:block absolute top-4 left-1/2 w-full h-0.5 ${
                          currentLevel > st.level
                            ? 'bg-emerald-500'
                            : 'bg-gray-200'
                        }`}
                      />
                    )}

                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                        isCompleted
                          ? 'bg-emerald-600 text-white'
                          : isCurrent
                          ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                          : 'border border-gray-300 bg-white text-gray-400'
                      }`}
                    >
                      {isCompleted ? (
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      ) : (
                        st.level
                      )}
                    </div>

                    <h3
                      className={`text-sm font-bold mt-3 ${
                        isCompleted || isCurrent
                          ? 'text-gray-900'
                          : 'text-gray-400'
                      }`}
                    >
                      {st.title}
                    </h3>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7">
              <div className="flex items-center gap-2.5 mb-5">
                <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                    />
                  </svg>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Items ({totalItemCount})
                </h2>
              </div>

              <div className="divide-y divide-gray-100">
                {items.map((item) => {
                  const hasImage =
                    item.productImageUrl && !failedImages[item.productId];

                  return (
                    <div
                      key={item.productId}
                      className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-5"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-16 h-16 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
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
                            Qty {item.quantity} &times; &#8377;
                            {Number(item.unitPrice || 0).toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>

                      <div className="text-right flex-shrink-0">
                        <span className="text-sm sm:text-base font-bold text-gray-900">
                          &#8377;
                          {Number(item.totalPrice || item.unitPrice * item.quantity).toLocaleString(
                            'en-IN'
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Delivery address
                </h2>
              </div>

              <div className="pl-10">
                <span className="font-bold text-sm sm:text-base text-gray-900 block mb-1">
                  {order.shippingFullName}
                </span>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-2">
                  {formattedAddress}
                </p>
                <p className="text-xs sm:text-sm text-gray-500 font-medium">
                  +91 {order.shippingPhoneNumber}
                </p>
              </div>
            </div>

            <CheckoutSummary
              totalPrice={order.totalPrice}
              totalItems={totalItemCount}
            />
          </div>
        </div>
      </div>

      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-gray-100 text-left relative animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 flex items-center justify-center mb-4">
              <svg
                className="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">
              Cancel this order?
            </h3>

            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Are you sure to cancel the order with ID #{formatOrderId(order.orderId)}?
            </p>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={isCancelling}
                onClick={() => setIsCancelModalOpen(false)}
                className="flex-1 py-3 rounded-xl text-sm font-semibold"
              >
                Keep order
              </Button>

              <button
                type="button"
                disabled={isCancelling}
                onClick={handleConfirmCancel}
                className="flex-1 py-3 px-4 rounded-xl text-sm font-semibold bg-[#D03B0D] hover:bg-[#B5320A] text-white shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isCancelling ? (
                  <>
                    <Spinner size="sm" className="text-white" />
                    <span>Cancelling...</span>
                  </>
                ) : (
                  <span>Yes, cancel</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default OrderDetails;
