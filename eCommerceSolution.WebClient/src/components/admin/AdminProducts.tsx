import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import productService from '../../services/productService';
import { PagedResult, ProductResponse } from '../../types/product.types';
import Button from '../common/Button';
import Pagination from '../common/Pagination';
import SearchBar from '../common/SearchBar';
import Spinner from '../common/Spinner';

const PAGE_LIMIT = 6;

const ADMIN_STATUS_TABS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'lowstock', label: 'Low stock' },
] as const;

function ProductThumbnail({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="w-11 h-11 rounded-[10px] bg-[#F0EEE7] border border-[#E9E6DD]/70 overflow-hidden flex-shrink-0 flex items-center justify-center text-[#3355FF] font-bold text-sm">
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

function StockIndicator({ quantity, isLowStock }: { quantity: number; isLowStock: boolean }) {
  if (quantity <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
        Out of stock
      </span>
    );
  }

  if (isLowStock) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
        {quantity} left · Low stock
      </span>
    );
  }

  return <span className="text-sm font-medium text-[#16181C]">{quantity}</span>;
}

function ActiveStatusSwitch({
  product,
  isToggling,
  onToggle,
}: {
  product: ProductResponse;
  isToggling: boolean;
  onToggle: (product: ProductResponse) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <button
        type="button"
        role="switch"
        aria-checked={product.isActive}
        aria-label={`Toggle active status for ${product.productName}`}
        disabled={isToggling}
        onClick={() => onToggle(product)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
          product.isActive ? 'bg-[#109856]' : 'bg-neutral-300'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
            product.isActive ? 'translate-x-[23px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
      <span
        className={`text-xs font-semibold ${
          product.isActive ? 'text-[#109856]' : 'text-[#83887B]'
        }`}
      >
        {product.isActive ? 'Active' : 'Inactive'}
      </span>
      {isToggling && <Spinner size="sm" className="text-[#3355FF]" />}
    </div>
  );
}

export function AdminProducts() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get('page')) || 1;
  const urlSearch = searchParams.get('search') || '';
  const rawStatus = searchParams.get('status')?.toLowerCase() || 'all';
  const activeStatus = ADMIN_STATUS_TABS.some((tab) => tab.value === rawStatus)
    ? rawStatus
    : 'all';

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [pagedProducts, setPagedProducts] = useState<PagedResult<ProductResponse> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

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

  const fetchProducts = async (pageNumber: number, searchQuery: string, statusFilter: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await productService.getProductsAdmin({
        page: pageNumber,
        limit: PAGE_LIMIT,
        search: searchQuery || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setPagedProducts(data);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || 'Unable to load products.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(page, urlSearch, activeStatus);
  }, [page, urlSearch, activeStatus]);

  const products = pagedProducts?.items || [];
  const totalCount = pagedProducts?.totalCount || 0;
  const currentPage = pagedProducts?.page || 1;
  const totalPages = pagedProducts?.totalPages || 1;
  const pageSize = pagedProducts?.limit || PAGE_LIMIT;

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

  const handleStatusToggle = async (product: ProductResponse) => {
    setStatusError(null);
    setTogglingId(product.productId);
    try {
      const updatedProduct = await productService.updateProductStatus(product.productId, {
        isActive: !product.isActive,
      });
      if (activeStatus === 'active' || activeStatus === 'inactive') {
        await fetchProducts(page, urlSearch, activeStatus);
      } else {
        setPagedProducts((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((item) =>
                  item.productId === product.productId ? updatedProduct : item
                ),
              }
            : prev
        );
      }
    } catch (err: any) {
      setStatusError(
        err?.response?.data?.message || `Failed to update status for "${product.productName}".`
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#16181C] tracking-tight m-0">
            Products
          </h1>
          <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
            {isLoading && !pagedProducts
              ? 'Loading products...'
              : `${totalCount} ${totalCount === 1 ? 'product' : 'products'}`}
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => navigate('/admin/products/new')}
          className="bg-[#3355FF] hover:bg-[#2544DD] text-white rounded-xl px-4 py-2.5 text-sm font-semibold self-start sm:self-auto shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.3" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span>Add product</span>
        </Button>
      </div>

      {statusError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium flex items-center justify-between gap-3">
          <span>{statusError}</span>
          <button
            type="button"
            onClick={() => setStatusError(null)}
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
              placeholder="Search by product..."
            />
            {isLoading && pagedProducts && (
              <Spinner size="sm" className="text-[#3355FF] flex-shrink-0" />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[13px] font-semibold">
            {ADMIN_STATUS_TABS.map((tab) => {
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
                  {isSelected && (!isLoading || pagedProducts) && (
                    <span className="px-1.5 py-0.5 rounded-full text-[11px] leading-none bg-white/20 text-white">
                      {totalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {isLoading && !pagedProducts ? (
          <div className="border-t border-[#E9E6DD] divide-y divide-[#E9E6DD]">
            {Array.from({ length: PAGE_LIMIT }).map((_, index) => (
              <div key={index} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 flex-1">
                  <div className="w-11 h-11 rounded-[10px] bg-neutral-200/70 animate-pulse flex-shrink-0" />
                  <div className="h-3.5 w-48 bg-neutral-200/70 rounded animate-pulse" />
                </div>
                <div className="h-7 w-16 bg-neutral-200/70 rounded-lg animate-pulse" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="border-t border-[#E9E6DD] py-14 px-6 text-center">
            <p className="text-base font-semibold text-[#16181C] mb-1">
              {loadError}
            </p>
            <p className="text-xs sm:text-sm text-[#83887B] mb-4">
              Please check your connection and try again.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => fetchProducts(page, urlSearch, activeStatus)}>
              Retry
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="border-t border-[#E9E6DD] py-14 px-6 text-center">
            <p className="text-base font-semibold text-[#16181C] mb-1">
              No products found
            </p>
            <p className="text-xs sm:text-sm text-[#83887B] mb-5">
              {urlSearch
                ? `No products matched "${urlSearch}".`
                : activeStatus !== 'all'
                  ? 'No products match the selected filter.'
                  : 'Get started by adding your first product to the store.'}
            </p>
            {urlSearch ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setSearchInput('')}>
                Clear search
              </Button>
            ) : activeStatus !== 'all' ? (
              <Button type="button" variant="outline" size="sm" onClick={() => handleStatusFilterChange('all')}>
                Show all products
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => navigate('/admin/products/new')}
                className="bg-[#3355FF] hover:bg-[#2544DD]"
              >
                + Add product
              </Button>
            )}
          </div>
        ) : (
          <div className={isLoading ? 'opacity-65 transition-opacity duration-150' : ''}>
            <div className="hidden md:block overflow-x-auto border-t border-[#E9E6DD]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F5] border-b border-[#E9E6DD] text-[11px] font-bold tracking-wider text-[#83887B] uppercase">
                    <th className="py-3 pl-5 pr-3">Product</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Price</th>
                    <th className="py-3 px-3">Stock</th>
                    <th className="py-3 px-3">Active</th>
                    <th className="py-3 pl-3 pr-5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E6DD]">
                  {products.map((product) => (
                    <tr key={product.productId} className="hover:bg-[#FAF9F5]/70 transition-colors">
                      <td className="py-3.5 pl-5 pr-3">
                        <div className="flex items-center gap-3.5 min-w-[210px]">
                          <ProductThumbnail
                            src={product.productImagePath}
                            name={product.productName}
                          />
                          <span className="text-sm font-semibold text-[#16181C] line-clamp-2">
                            {product.productName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-[13.5px] text-[#5F5E5A] whitespace-nowrap">
                        {product.categoryName || '—'}
                      </td>
                      <td className="py-3.5 px-3 text-sm font-semibold text-[#16181C] whitespace-nowrap">
                        {'₹' + product.unitPrice.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StockIndicator quantity={product.quantityInStock} isLowStock={product.isLowStock} />
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <ActiveStatusSwitch
                          product={product}
                          isToggling={togglingId === product.productId}
                          onToggle={handleStatusToggle}
                        />
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/admin/products/${product.productId}/edit`)}
                          className="rounded-lg border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] font-semibold"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                          </svg>
                          <span>Edit</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden border-t border-[#E9E6DD] divide-y divide-[#E9E6DD]">
              {products.map((product) => (
                <div key={product.productId} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <ProductThumbnail
                      src={product.productImagePath}
                      name={product.productName}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#16181C] truncate">
                        {product.productName}
                      </p>
                      <p className="text-xs text-[#83887B] mt-0.5">
                        {product.categoryName || '—'}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-sm font-bold text-[#16181C]">
                          {'₹' + product.unitPrice.toLocaleString('en-IN')}
                        </span>
                        <StockIndicator quantity={product.quantityInStock} isLowStock={product.isLowStock} />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <ActiveStatusSwitch
                      product={product}
                      isToggling={togglingId === product.productId}
                      onToggle={handleStatusToggle}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/products/${product.productId}/edit`)}
                      className="rounded-lg border-[#E4E1D8] text-[#16181C] font-semibold"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                      </svg>
                      <span>Edit</span>
                    </Button>
                  </div>
                </div>
              ))}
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

export default AdminProducts;
