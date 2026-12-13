import { useMemo, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { useGetProductsQuery } from '../../store/slices/productApiSlice';
import { ProductCard } from './ProductCard';
import { Pagination } from '../common/Pagination';

export function ProductListing() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categories = useSelector((state: RootState) => state.categories.items);

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || undefined;
  const categoryId = searchParams.get('category') || searchParams.get('categoryId') || undefined;

  const { data, isLoading, isFetching } = useGetProductsQuery({
    page,
    limit: 12,
    search,
    categoryId,
  });

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [categoryId, search, page]);

  const products = data?.items || [];
  const totalCount = data?.totalCount || 0;
  const currentPage = data?.page || 1;
  const totalPages = data?.totalPages || 1;
  const pageSize = data?.limit || 12;

  const categoryName = useMemo(() => {
    if (!categoryId) return null;
    for (const category of categories) {
      if (category.categoryId === categoryId) {
        return category.categoryName;
      }
      const subCategory = category.subCategories?.find((sub) => sub.categoryId === categoryId);
      if (subCategory) {
        return subCategory.categoryName;
      }
    }
    return products[0]?.categoryName || null;
  }, [categoryId, categories, products]);

  const pageTitle = search
    ? `Results for "${search}"`
    : categoryId
    ? categoryName || 'Products'
    : 'All products';

  const showLoadingSkeleton = isLoading || isFetching;

  const handlePageChange = (newPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(newPage));
    setSearchParams(next);
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#16181C] tracking-tight m-0">
          {pageTitle}
        </h1>
        <p className="text-[13px] text-[#83887B] mt-1.5 m-0">
          {showLoadingSkeleton
            ? 'Loading products...'
            : `${totalCount} ${totalCount === 1 ? 'product' : 'products'}`}
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <aside className="hidden lg:block w-60 flex-shrink-0" />

        <div className="flex-1 w-full max-w-[820px] min-w-0">
          {showLoadingSkeleton ? (
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {Array.from({ length: pageSize }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-[#E9E6DD] rounded-[14px] overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-gradient-to-r from-[#F0EEE7] via-[#F8F7F2] to-[#F0EEE7] bg-[length:200%_100%] animate-pulse" />
                  <div className="p-2.5 sm:p-3.5 space-y-2 sm:space-y-2.5">
                    <div className="h-2.5 w-1/3 bg-neutral-200/70 rounded-sm animate-pulse" />
                    <div className="h-3.5 w-4/5 bg-neutral-200/70 rounded-sm animate-pulse" />
                    <div className="h-3 w-1/2 bg-neutral-200/70 rounded-sm animate-pulse" />
                    <div className="h-4 w-1/4 bg-neutral-200/70 rounded-sm animate-pulse mt-2" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#E9E6DD] rounded-2xl text-center py-16 px-6 text-[#83887B]">
              <p className="text-[17px] font-semibold text-[#16181C] mb-1.5">
                No products found
              </p>
              <p className="text-[13.5px] mb-5">
                Try adjusting your search query or explore another category.
              </p>
              <Link
                to="/"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#3355FF] hover:bg-[#2544DD] text-white text-sm font-semibold transition-colors"
              >
                Back to home
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                {products.map((product) => (
                  <ProductCard
                    key={product.productId}
                    product={product}
                  />
                ))}
              </div>

              <Pagination
                page={currentPage}
                totalPages={totalPages}
                totalItems={totalCount}
                pageSize={pageSize}
                onChange={handlePageChange}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductListing;
