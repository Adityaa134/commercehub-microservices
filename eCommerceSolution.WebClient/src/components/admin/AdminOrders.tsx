import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import orderService from '../../services/orderService';
import { PagedResult } from '../../types/product.types';
import {
  AdminOrderResponse,
  formatOrderDate,
  formatOrderId,
  getNextOrderStatusAction,
  getOrderStatusBadge,
} from '../../types/order.types';
import Button from '../common/Button';
import Pagination from '../common/Pagination';
import SearchBar from '../common/SearchBar';
import Spinner from '../common/Spinner';

const PAGE_LIMIT = 6;

const ADMIN_ORDER_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

function OrderActionButtons({
  order,
  isUpdating,
  onUpdateStatus,
  onView,
}: {
  order: AdminOrderResponse;
  isUpdating: boolean;
  onUpdateStatus: (order: AdminOrderResponse, nextStatus: string) => void;
  onView: (orderId: string) => void;
}) {
  const nextAction = getNextOrderStatusAction(order.orderStatus);

  return (
    <div className="inline-flex items-center gap-2 justify-end">
      {nextAction.nextStatus && nextAction.buttonLabel && (
        <Button
          type="button"
          variant={nextAction.nextStatus === 'Confirmed' ? 'primary' : 'outline'}
          size="sm"
          isLoading={isUpdating}
          disabled={isUpdating}
          onClick={() => onUpdateStatus(order, nextAction.nextStatus!)}
          className={
            nextAction.nextStatus === 'Confirmed'
              ? 'bg-[#3355FF] hover:bg-[#2544DD] text-white rounded-lg font-semibold'
              : 'rounded-lg border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] font-semibold'
          }
        >
          {nextAction.buttonLabel}
        </Button>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onView(order.orderId)}
        className="rounded-lg border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] font-semibold"
      >
        View
      </Button>
    </div>
  );
}

export function AdminOrders() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get('page')) || 1;
  const urlSearch = searchParams.get('search') || '';
  const rawStatus = searchParams.get('status')?.toLowerCase() || 'all';
  const activeStatus = ADMIN_ORDER_STATUS_TABS.some((tab) => tab.value === rawStatus)
    ? rawStatus
    : 'all';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [pagedOrders, setPagedOrders] = useState<PagedResult<AdminOrderResponse> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;

    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('search', trimmed);
      } else {
        next.delete('search');
      }
      next.set('page', '1');
      setSearchParams(next);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, urlSearch, searchParams, setSearchParams]);

  const fetchOrders = async (pageNumber: number, searchQuery: string, statusFilter: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await orderService.getOrdersAdmin({
        page: pageNumber,
        limit: PAGE_LIMIT,
        search: searchQuery || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setPagedOrders(data);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || 'Unable to load orders.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders(page, urlSearch, activeStatus);
  }, [page, urlSearch, activeStatus]);

  const handlePageChange = (newPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(newPage));
    setSearchParams(next);
  };

  const handleStatusFilterChange = (statusValue: string) => {
    const next = new URLSearchParams(searchParams);
    if (statusValue === 'all') {
      next.delete('status');
    } else {
      next.set('status', statusValue);
    }
    next.set('page', '1');
    setSearchParams(next);
  };

  const handleStatusUpdate = async (order: AdminOrderResponse, nextStatus: string) => {
    setActionError(null);
    setUpdatingId(order.orderId);
    try {
      const updatedOrder = await orderService.updateOrderStatus(order.orderId, {
        orderStatus: nextStatus,
      });
      if (activeStatus !== 'all') {
        await fetchOrders(page, urlSearch, activeStatus);
      } else {
        setPagedOrders((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.orderId === order.orderId
                    ? { ...item, orderStatus: updatedOrder.orderStatus || nextStatus }
                    : item
                ),
              }
            : prev
        );
      }
    } catch (err: any) {
      setActionError(
        err?.response?.data?.message ||
          `Failed to update status for #${formatOrderId(order.orderId)}.`
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const orders = pagedOrders?.items || [];
  const totalCount = pagedOrders?.totalCount || 0;
  const currentPage = pagedOrders?.page || 1;
  const totalPages = pagedOrders?.totalPages || 1;
  const pageSize = pagedOrders?.limit || PAGE_LIMIT;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold text-[#16181C] tracking-tight m-0">
          Orders
        </h1>
        <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
          {isLoading && !pagedOrders
            ? 'Loading orders...'
            : `${totalCount} ${totalCount === 1 ? 'order' : 'orders'}`}
        </p>
      </div>

      {actionError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium flex items-center justify-between gap-3">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss error"
            className="text-red-500 hover:text-red-700 cursor-pointer flex-shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}

      <div className="bg-white border border-[#E9E6DD] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3">
            <SearchBar
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search by order ID or customer"
            />
            {isLoading && pagedOrders && (
              <Spinner size="sm" className="text-[#3355FF] flex-shrink-0" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] font-semibold">
            {ADMIN_ORDER_STATUS_TABS.map((tab) => {
              const isSelected = activeStatus === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleStatusFilterChange(tab.value)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#16181C] text-white'
                      : 'text-[#5F5E5A] hover:bg-[#FAF9F5] hover:text-[#16181C]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isSelected && (!isLoading || pagedOrders) && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] leading-none bg-white/20 text-white">
                      {totalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {isLoading && !pagedOrders ? (
          <div className="border-t border-[#E9E6DD] py-16 flex flex-col items-center justify-center gap-3 text-[#83887B]">
            <Spinner size="lg" className="text-[#3355FF]" />
            <p className="text-sm font-medium m-0">Loading orders...</p>
          </div>
        ) : loadError ? (
          <div className="border-t border-[#E9E6DD] py-14 px-6 text-center">
            <p className="text-base font-semibold text-[#16181C] mb-1">
              {loadError}
            </p>
            <p className="text-xs sm:text-sm text-[#83887B] mb-4">
              Please check your connection and try again.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchOrders(page, urlSearch, activeStatus)}
            >
              Retry
            </Button>
          </div>
        ) : orders.length === 0 ? (
          <div className="border-t border-[#E9E6DD] py-14 px-6 text-center">
            <p className="text-base font-semibold text-[#16181C] mb-1">No orders found</p>
            <p className="text-xs sm:text-sm text-[#83887B] m-0">
              {urlSearch || activeStatus !== 'all'
                ? 'Try adjusting your search or filter.'
                : 'Customer orders will appear here once placed.'}
            </p>
          </div>
        ) : (
          <div>
            <div className="hidden md:block overflow-x-auto border-t border-[#E9E6DD]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#E9E6DD] text-[11px] font-bold tracking-wider text-[#83887B] uppercase">
                    <th className="py-3 pl-5 pr-3">Order</th>
                    <th className="py-3 px-3">Customer</th>
                    <th className="py-3 px-3">Items</th>
                    <th className="py-3 px-3">Total</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E6DD]">
                  {orders.map((order) => {
                    const statusBadge = getOrderStatusBadge(order.orderStatus);

                    return (
                      <tr key={order.orderId} className="hover:bg-[#FAF9F5]/70 transition-colors">
                        <td className="py-3.5 pl-5 pr-3 whitespace-nowrap">
                          <p className="text-sm font-bold text-[#16181C] m-0">
                            #{formatOrderId(order.orderId)}
                          </p>
                          <p className="text-xs text-[#83887B] mt-0.5 m-0">
                            {formatOrderDate(order.orderDate, true)}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <p className="text-sm font-semibold text-[#16181C] m-0">
                            {order.shippingFullName}
                          </p>
                          <p className="text-xs text-[#83887B] mt-0.5 m-0">
                            {order.shippingCity}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-[13.5px] text-[#5F5E5A] whitespace-nowrap">
                          {order.totalItems} {order.totalItems === 1 ? 'item' : 'items'}
                        </td>
                        <td className="py-3.5 px-3 text-sm font-semibold text-[#16181C] whitespace-nowrap">
                          {'₹' + order.totalPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                            <span>{statusBadge.status}</span>
                          </span>
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <OrderActionButtons
                            order={order}
                            isUpdating={updatingId === order.orderId}
                            onUpdateStatus={handleStatusUpdate}
                            onView={(id) => navigate(`/admin/orders/${id}`)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden border-t border-[#E9E6DD] divide-y divide-[#E9E6DD]">
              {orders.map((order) => {
                const statusBadge = getOrderStatusBadge(order.orderStatus);

                return (
                  <div key={order.orderId} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#16181C] m-0">
                          #{formatOrderId(order.orderId)}
                        </p>
                        <p className="text-xs text-[#83887B] mt-0.5 m-0">
                          {formatOrderDate(order.orderDate, true)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadge.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                        <span>{statusBadge.status}</span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-[#16181C] m-0">{order.shippingFullName}</p>
                        <p className="text-xs text-[#83887B] m-0">
                          {order.shippingCity} · {order.totalItems} {order.totalItems === 1 ? 'item' : 'items'}
                        </p>
                      </div>
                      <span className="font-bold text-[#16181C]">
                        {'₹' + order.totalPrice.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex justify-end pt-1">
                      <OrderActionButtons
                        order={order}
                        isUpdating={updatingId === order.orderId}
                        onUpdateStatus={handleStatusUpdate}
                        onView={(id) => navigate(`/admin/orders/${id}`)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <Pagination
        page={currentPage}
        totalPages={totalPages}
        totalItems={totalCount}
        pageSize={pageSize}
        onChange={handlePageChange}
      />
    </div>
  );
}

export default AdminOrders;
