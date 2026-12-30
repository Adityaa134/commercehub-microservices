import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import categoryService from '../../services/categoryService';
import { CategoryResponse } from '../../types/category.types';
import Button from '../common/Button';
import SearchBar from '../common/SearchBar';
import Spinner from '../common/Spinner';

function CategoryThumbnail({
  src,
  name,
  size = 'md',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl text-xl'
      : size === 'sm'
        ? 'w-9 h-9 rounded-lg text-xs'
        : 'w-10 h-10 rounded-[10px] text-sm';

  return (
    <div
      className={`${sizeClass} bg-[#EAEEFF] text-[#3355FF] border border-[#DCE3FF] overflow-hidden flex-shrink-0 flex items-center justify-center font-bold`}
    >
      {!failed && src ? (
        <img
          src={src}
          alt={name}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{name[0]?.toUpperCase() || 'C'}</span>
      )}
    </div>
  );
}

function CategoryStatusSwitch({
  category,
  isToggling,
  onToggle,
}: {
  category: CategoryResponse;
  isToggling: boolean;
  onToggle: (category: CategoryResponse) => void;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <button
        type="button"
        role="switch"
        aria-checked={category.isActive}
        aria-label={`Toggle active status for ${category.categoryName}`}
        disabled={isToggling}
        onClick={() => onToggle(category)}
        className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${category.isActive ? 'bg-[#109856]' : 'bg-neutral-300'
          }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${category.isActive ? 'translate-x-[23px]' : 'translate-x-[3px]'
            }`}
        />
      </button>
      <span
        className={`text-xs font-semibold ${category.isActive ? 'text-[#109856]' : 'text-[#83887B]'
          }`}
      >
        {category.isActive ? 'Active' : 'Inactive'}
      </span>
      {isToggling && <Spinner size="sm" className="text-[#3355FF]" />}
    </div>
  );
}

export function AdminCategories() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlSearch = searchParams.get('search') || '';
  const selectedIdParam = searchParams.get('categoryId') || '';

  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [searchInput, setSearchInput] = useState(urlSearch);
  const [hasLoaded, setHasLoaded] = useState(false);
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
      setSearchParams(next);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, urlSearch, searchParams, setSearchParams]);

  const fetchCategories = async (searchQuery: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await categoryService.getCategoriesAdmin(searchQuery || undefined);
      setCategories(data);
      setHasLoaded(true);
    } catch (err: any) {
      setLoadError(err?.response?.data?.message || 'Unable to load categories.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories(urlSearch);
  }, [urlSearch]);

  const totalSubcategories = categories.reduce(
    (sum, cat) => sum + (cat.subCategories?.length || 0),
    0
  );

  const selectedCategory =
    categories.find((cat) => cat.categoryId === selectedIdParam) ||
    categories[0] ||
    null;

  const subCategories = selectedCategory?.subCategories || [];

  const handleSelectParent = (categoryId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('categoryId', categoryId);
    setSearchParams(next);
  };

  const handleStatusToggle = async (target: CategoryResponse) => {
    setStatusError(null);
    setTogglingId(target.categoryId);
    try {
      const updated = await categoryService.updateCategoryStatus(target.categoryId, {
        isActive: !target.isActive,
      });

      setCategories((prev) =>
        prev.map((parent) => {
          if (parent.categoryId === target.categoryId) {
            return {
              ...parent,
              isActive: updated.isActive,
            };
          }

          if (parent.subCategories?.some((sub) => sub.categoryId === target.categoryId)) {
            return {
              ...parent,
              subCategories: parent.subCategories.map((sub) =>
                sub.categoryId === target.categoryId
                  ? { ...sub, isActive: updated.isActive }
                  : sub
              ),
            };
          }

          return parent;
        })
      );
    } catch (err: any) {
      setStatusError(
        err?.response?.data?.message ||
        `Failed to update status for "${target.categoryName}".`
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
            Categories
          </h1>
          <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
            {isLoading && !hasLoaded
              ? 'Loading categories...'
              : `${categories.length} ${categories.length === 1 ? 'category' : 'categories'} · ${totalSubcategories} ${totalSubcategories === 1 ? 'subcategory' : 'subcategories'}`}
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => navigate('/admin/categories/new')}
          className="bg-[#3355FF] hover:bg-[#2544DD] text-white rounded-xl px-4 py-2.5 text-sm font-semibold self-start sm:self-auto shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.3" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          <span>Add category</span>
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

      {isLoading && !hasLoaded ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-[#E9E6DD] rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="h-10 bg-neutral-200/70 rounded-xl animate-pulse" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="h-16 bg-neutral-200/70 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="lg:col-span-8 space-y-5">
            <div className="h-24 bg-white border border-[#E9E6DD] rounded-2xl p-5 flex items-center gap-4 shadow-sm">
              <div className="w-14 h-14 rounded-2xl bg-neutral-200/70 animate-pulse" />
              <div className="h-5 w-44 bg-neutral-200/70 rounded animate-pulse" />
            </div>
            <div className="h-56 bg-white border border-[#E9E6DD] rounded-2xl p-5 shadow-sm flex items-center justify-center">
              <Spinner size="md" className="text-[#3355FF]" />
            </div>
          </div>
        </div>
      ) : loadError ? (
        <div className="bg-white border border-[#E9E6DD] rounded-2xl py-14 px-6 text-center shadow-sm">
          <p className="text-base font-semibold text-[#16181C] mb-1">{loadError}</p>
          <p className="text-xs sm:text-sm text-[#83887B] mb-4">
            Please check your connection and try again.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => fetchCategories(urlSearch)}>
            Retry
          </Button>
        </div>
      ) : categories.length === 0 && !urlSearch ? (
        <div className="bg-white border border-[#E9E6DD] rounded-2xl py-14 px-6 text-center shadow-sm">
          <p className="text-base font-semibold text-[#16181C] mb-1">No categories yet</p>
          <p className="text-xs sm:text-sm text-[#83887B] mb-5">
            Create your first parent category to organize store products.
          </p>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => navigate('/admin/categories/new')}
            className="bg-[#3355FF] hover:bg-[#2544DD]"
          >
            + Add category
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-[#E9E6DD] rounded-2xl shadow-sm overflow-hidden">
            <div className="p-3.5 border-b border-[#E9E6DD] flex items-center gap-2.5">
              <SearchBar
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search categories"
              />
              {isLoading && hasLoaded && (
                <Spinner size="sm" className="text-[#3355FF] flex-shrink-0" />
              )}
            </div>

            {categories.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-3">
                <p className="text-sm font-semibold text-[#16181C]">No matching categories</p>
                <p className="text-xs text-[#83887B]">
                  No categories matched "{urlSearch}".
                </p>
                <Button type="button" variant="outline" size="sm" onClick={() => setSearchInput('')}>
                  Clear search
                </Button>
              </div>
            ) : (
              <div className={`p-2.5 space-y-1.5 max-h-[420px] lg:max-h-[560px] overflow-y-auto ${isLoading ? 'opacity-65 transition-opacity duration-150' : ''}`}>
                {categories.map((parent) => {
                  const isSelected = selectedCategory?.categoryId === parent.categoryId;
                  const subCount = parent.subCategories?.length || 0;

                  return (
                    <button
                      key={parent.categoryId}
                      type="button"
                      onClick={() => handleSelectParent(parent.categoryId)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${isSelected
                        ? 'bg-[#EEF2FF] border-[#C7D2FE]'
                        : 'bg-[#FAF9F5]/60 hover:bg-[#FAF9F5] border-transparent'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryThumbnail
                          src={parent.categoryImagePath}
                          name={parent.categoryName}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#16181C] truncate">
                              {parent.categoryName}
                            </span>
                            {!parent.isActive && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-neutral-200 text-neutral-600 flex-shrink-0">
                                Inactive
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#83887B] mt-0.5 m-0">
                            {subCount} {subCount === 1 ? 'subcategory' : 'subcategories'} ·{' '}
                            {parent.productCount ?? 0}{' '}
                            {(parent.productCount ?? 0) === 1 ? 'product' : 'products'}
                          </p>
                        </div>
                      </div>

                      <svg
                        className={`w-4 h-4 flex-shrink-0 ${isSelected ? 'text-[#3355FF]' : 'text-[#83887B]'
                          }`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 space-y-5">
            {selectedCategory ? (
              <>
                <div className="bg-white border border-[#E9E6DD] rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <CategoryThumbnail
                      src={selectedCategory.categoryImagePath}
                      name={selectedCategory.categoryName}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold text-[#16181C] truncate m-0">
                        {selectedCategory.categoryName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F0EEE7] text-[#5F5E5A]">
                          {selectedCategory.subCategories.length}{' '}
                          {selectedCategory.subCategories.length === 1 ? 'subcategory' : 'subcategories'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F0EEE7] text-[#5F5E5A]">
                          {selectedCategory.productCount ?? 0}{' '}
                          {(selectedCategory.productCount ?? 0) === 1 ? 'product' : 'products'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E9E6DD]">
                    <CategoryStatusSwitch
                      category={selectedCategory}
                      isToggling={togglingId === selectedCategory.categoryId}
                      onToggle={handleStatusToggle}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/categories/${selectedCategory.categoryId}/edit`)}
                      className="rounded-xl border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] font-semibold px-3.5 py-2"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                      </svg>
                      <span>Edit</span>
                    </Button>
                  </div>
                </div>

                <div className="bg-white border border-[#E9E6DD] rounded-2xl shadow-sm overflow-hidden">
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#16181C] m-0">Subcategories</h3>
                      <p className="text-xs text-[#83887B] mt-0.5 m-0">
                        Products are added under these.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate(`/admin/categories/new?parentId=${selectedCategory.categoryId}`)
                      }
                      className="rounded-xl border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] font-semibold px-3.5 py-2 self-start sm:self-auto"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                      <span>Add subcategory</span>
                    </Button>
                  </div>

                  {!selectedCategory.isActive && (
                    <div className="mx-5 mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium flex items-center gap-2">
                      <svg className="w-4 h-4 flex-shrink-0 text-amber-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                      </svg>
                      <span>
                        Parent category is inactive — subcategories and their products are hidden from customers.
                      </span>
                    </div>
                  )}

                  {subCategories.length === 0 ? (
                    <div className="border-t border-[#E9E6DD] py-12 px-5 text-center space-y-3">
                      <p className="text-sm font-semibold text-[#16181C]">
                        {urlSearch
                          ? `No subcategories matched "${urlSearch}"`
                          : `No subcategories under ${selectedCategory.categoryName} yet`}
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          navigate(`/admin/categories/new?parentId=${selectedCategory.categoryId}`)
                        }
                      >
                        + Add subcategory
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="hidden sm:block overflow-x-auto border-t border-[#E9E6DD]">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-[#FAF9F5] border-b border-[#E9E6DD] text-[11px] font-bold tracking-wider text-[#83887B] uppercase">
                              <th className="py-3 pl-5 pr-3">Name</th>
                              <th className="py-3 px-3">Products</th>
                              <th className="py-3 px-3">Status</th>
                              <th className="py-3 pl-3 pr-5 text-right">Edit</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E9E6DD]">
                            {subCategories.map((sub) => (
                              <tr key={sub.categoryId} className="hover:bg-[#FAF9F5]/70 transition-colors">
                                <td className="py-3.5 pl-5 pr-3">
                                  <span className="text-sm font-semibold text-[#16181C]">
                                    {sub.categoryName}
                                  </span>
                                </td>
                                <td className="py-3.5 px-3 text-[13.5px] text-[#5F5E5A] whitespace-nowrap">
                                  {sub.productCount ?? 0}{' '}
                                  {(sub.productCount ?? 0) === 1 ? 'product' : 'products'}
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <CategoryStatusSwitch
                                    category={sub}
                                    isToggling={togglingId === sub.categoryId}
                                    onToggle={handleStatusToggle}
                                  />
                                </td>
                                <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    aria-label={`Edit ${sub.categoryName}`}
                                    onClick={() => navigate(`/admin/categories/${sub.categoryId}/edit`)}
                                    className="rounded-lg border-[#E4E1D8] text-[#16181C] hover:bg-[#FAF9F5] p-2"
                                  >
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                                    </svg>
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="sm:hidden border-t border-[#E9E6DD] divide-y divide-[#E9E6DD]">
                        {subCategories.map((sub) => (
                          <div key={sub.categoryId} className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0 space-y-2">
                              <div>
                                <p className="text-sm font-semibold text-[#16181C] truncate m-0">
                                  {sub.categoryName}
                                </p>
                                <p className="text-xs text-[#83887B] mt-0.5 m-0">
                                  {sub.productCount ?? 0}{' '}
                                  {(sub.productCount ?? 0) === 1 ? 'product' : 'products'}
                                </p>
                              </div>
                              <CategoryStatusSwitch
                                category={sub}
                                isToggling={togglingId === sub.categoryId}
                                onToggle={handleStatusToggle}
                              />
                            </div>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`Edit ${sub.categoryName}`}
                              onClick={() => navigate(`/admin/categories/${sub.categoryId}/edit`)}
                              className="rounded-lg border-[#E4E1D8] text-[#16181C] p-2 flex-shrink-0"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
                              </svg>
                            </Button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-white border border-[#E9E6DD] rounded-2xl p-8 text-center text-sm text-[#83887B] shadow-sm">
                {urlSearch
                  ? `No categories matched "${urlSearch}".`
                  : 'Select a category from the list to view and manage its subcategories.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminCategories;
