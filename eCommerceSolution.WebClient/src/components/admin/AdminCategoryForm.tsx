import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import categoryService from '../../services/categoryService';
import { CategoryResponse } from '../../types/category.types';
import Button from '../common/Button';
import Input from '../common/Input';
import Spinner from '../common/Spinner';

interface CategoryFormValues {
  parentCategoryId: string;
  categoryName: string;
  description: string;
  isActive: boolean;
}

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_NAME_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 500;

export function AdminCategoryForm() {
  const { categoryId } = useParams<{ categoryId?: string }>();
  const [searchParams] = useSearchParams();
  const initialParentId = searchParams.get('parentId') || '';
  const isEditMode = Boolean(categoryId);
  const navigate = useNavigate();

  const [parentCategories, setParentCategories] = useState<CategoryResponse[]>([]);
  const [category, setCategory] = useState<CategoryResponse | null>(null);
  const [hasSubCategories, setHasSubCategories] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    defaultValues: {
      parentCategoryId: initialParentId,
      categoryName: '',
      description: '',
      isActive: true,
    },
  });

  const parentCategoryIdValue = watch('parentCategoryId') || '';
  const categoryNameValue = watch('categoryName') || '';
  const descriptionValue = watch('description') || '';
  const isActiveValue = watch('isActive');

  const isTopLevel = !parentCategoryIdValue;
  const selectedParent =
    parentCategories.find((cat) => cat.categoryId === parentCategoryIdValue) || null;

  useEffect(() => {
    const loadFormData = async () => {
      setIsLoadingData(true);
      setLoadError(null);
      try {
        if (categoryId) {
          const [allParents, existingCategory] = await Promise.all([
            categoryService.getCategoriesAdmin(),
            categoryService.getCategoryByIdAdmin(categoryId),
          ]);

          setHasSubCategories(Boolean(existingCategory.subCategories?.length));
          setParentCategories(allParents.filter((p) => p.categoryId !== categoryId));
          setCategory(existingCategory);

          reset({
            parentCategoryId: existingCategory.parentCategoryId || '',
            categoryName: existingCategory.categoryName,
            description: existingCategory.description,
            isActive: existingCategory.isActive,
          });
        } else {
          const allParents = await categoryService.getCategoriesAdmin();
          setParentCategories(allParents);
          setHasSubCategories(false);
          setCategory(null);

          reset({
            parentCategoryId: initialParentId,
            categoryName: '',
            description: '',
            isActive: true,
          });
        }
      } catch (err: any) {
        setLoadError(err?.response?.data?.message || 'Failed to load category details.');
      } finally {
        setIsLoadingData(false);
      }
    };

    loadFormData();
  }, [categoryId, initialParentId, reset]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!isTopLevel) {
      setImageError(null);
    }
  }, [isTopLevel]);

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : '';
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setImageError('Only .jpg, .jpeg, .png types are allowed');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setImageError('File size must be less than 5 MB');
      setSelectedFile(null);
      e.target.value = '';
      return;
    }

    setImageError(null);
    setSelectedFile(file);
  };

  const applyServerErrors = (err: any) => {
    const backendErrors = err?.response?.data?.errors as Record<string, string[]> | undefined;
    if (backendErrors) {
      const fieldMap: Record<string, keyof CategoryFormValues> = {
        CategoryName: 'categoryName',
        Description: 'description',
        ParentCategoryId: 'parentCategoryId',
      };

      Object.entries(backendErrors).forEach(([key, messages]) => {
        if (!messages?.length) return;
        if (key === 'CategoryImage') {
          setImageError(messages[0]);
        } else if (fieldMap[key]) {
          setError(fieldMap[key], { message: messages[0] });
        }
      });
      return;
    }

    setError('root', {
      message:
        err?.response?.data?.message ||
        (isEditMode ? 'Failed to update category.' : 'Failed to create category.'),
    });
  };

  const requiresImage = isTopLevel && (!isEditMode || !category?.categoryImagePath);

  const onSubmit = async (values: CategoryFormValues) => {
    if (requiresImage && !selectedFile) {
      setImageError('Category Image is required for parent categories.');
      return;
    }

    const formData = new FormData();
    formData.append('CategoryName', values.categoryName.trim());
    formData.append('Description', values.description.trim());
    if (values.parentCategoryId) {
      formData.append('ParentCategoryId', values.parentCategoryId);
    }

    try {
      let savedCategory: CategoryResponse;

      if (!isEditMode) {
        formData.append('IsActive', String(values.isActive));
        if (!values.parentCategoryId && selectedFile) {
          formData.append('CategoryImage', selectedFile);
        }
        savedCategory = await categoryService.createCategory(formData);
      } else {
        if (!values.parentCategoryId && selectedFile) {
          formData.append('CategoryImage', selectedFile);
        }
        savedCategory = await categoryService.updateCategory(categoryId!, formData);
        if (category && values.isActive !== category.isActive) {
          savedCategory = await categoryService.updateCategoryStatus(categoryId!, {
            isActive: values.isActive,
          });
        }
      }

      const targetParentId = values.parentCategoryId || savedCategory.categoryId;
      navigate(
        targetParentId
          ? `/admin/categories?categoryId=${targetParentId}`
          : '/admin/categories'
      );
    } catch (err) {
      applyServerErrors(err);
    }
  };

  const displayedImageUrl = previewUrl || category?.categoryImagePath || null;
  const trimmedName = categoryNameValue.trim();

  if (isLoadingData) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-[#83887B]">
        <Spinner size="lg" className="text-[#3355FF]" />
        <p className="text-sm font-medium">
          {isEditMode ? 'Loading category details...' : 'Loading categories...'}
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white border border-[#E9E6DD] rounded-2xl p-8 text-center max-w-lg mx-auto shadow-sm">
        <p className="text-base font-semibold text-[#16181C] mb-1.5">{loadError}</p>
        <p className="text-sm text-[#83887B] mb-5">Go back to the categories list and try again.</p>
        <Button type="button" variant="outline" onClick={() => navigate('/admin/categories')}>
          Back to categories
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/categories"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F5E5A] hover:text-[#16181C] transition-colors mb-3"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          <span>Categories</span>
        </Link>

        <h1 className="text-2xl sm:text-[28px] font-bold text-[#16181C] tracking-tight m-0">
          {isEditMode ? 'Edit category' : 'Add category'}
        </h1>
        <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
          {selectedParent
            ? `Subcategory of ${selectedParent.categoryName}`
            : 'Top-level category shown in the store menu.'}
        </p>
      </div>

      {errors.root?.message && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium">
          {errors.root.message}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit, () => {
          if (requiresImage && !selectedFile) {
            setImageError('Category Image is required for parent categories.');
          }
        })}
        noValidate
        className="space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <h2 className="text-base font-bold text-[#16181C] m-0">Details</h2>

              <div className="space-y-1.5">
                <label
                  htmlFor="category-parent"
                  className="block text-xs font-semibold tracking-wide text-neutral-700"
                >
                  Parent category
                </label>
                <select
                  id="category-parent"
                  disabled={hasSubCategories}
                  {...register('parentCategoryId')}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-sm border border-neutral-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 focus:outline-none transition-all ${hasSubCategories
                    ? 'bg-[#FAF9F5] text-[#83887B] cursor-not-allowed'
                    : 'bg-white text-neutral-900'
                    }`}
                >
                  <option value="">None (top-level category)</option>
                  {parentCategories.map((parent) => (
                    <option key={parent.categoryId} value={parent.categoryId}>
                      {parent.categoryName}
                    </option>
                  ))}
                </select>
                {errors.parentCategoryId ? (
                  <p className="text-xs text-red-500 font-medium">{errors.parentCategoryId.message}</p>
                ) : (
                  <p className="text-xs text-[#83887B]">
                    {hasSubCategories
                      ? 'This category has subcategories, so it must stay top-level.'
                      : 'Leave empty to keep as a top-level category.'}
                  </p>
                )}
              </div>

              <Input
                label="Category name *"
                type="text"
                placeholder={isTopLevel ? 'e.g. Electronics' : 'e.g. Earbuds'}
                error={errors.categoryName?.message}
                {...register('categoryName', {
                  required: 'Category Name is required',
                  validate: (v) => v.trim().length > 0 || 'Category Name is required',
                  maxLength: {
                    value: MAX_NAME_LENGTH,
                    message: `Category Name cannot exceed ${MAX_NAME_LENGTH} characters`,
                  },
                })}
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="category-description"
                  className="block text-xs font-semibold tracking-wide text-neutral-700"
                >
                  Description *
                </label>
                <textarea
                  id="category-description"
                  rows={3}
                  placeholder={
                    isTopLevel
                      ? 'What kind of products belong to this category?'
                      : 'Describe what products belong in this subcategory'
                  }
                  {...register('description', {
                    required: 'Category Description is required',
                    validate: (v) => v.trim().length > 0 || 'Category Description is required',
                    maxLength: {
                      value: MAX_DESCRIPTION_LENGTH,
                      message: `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters`,
                    },
                  })}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-sm bg-white text-neutral-900 placeholder-neutral-400 border border-neutral-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 focus:outline-none transition-all resize-y ${errors.description ? '!border-red-500 !focus:ring-red-500/10' : ''
                    }`}
                />
                <div className="flex items-center justify-between gap-2">
                  {errors.description ? (
                    <p className="text-xs text-red-500 font-medium">{errors.description.message}</p>
                  ) : (
                    <span />
                  )}
                  <p
                    className={`text-xs ${descriptionValue.length > MAX_DESCRIPTION_LENGTH
                      ? 'text-red-500 font-semibold'
                      : 'text-[#83887B]'
                      }`}
                  >
                    {descriptionValue.length}/{MAX_DESCRIPTION_LENGTH} characters
                  </p>
                </div>
              </div>

              {isTopLevel ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-semibold tracking-wide text-neutral-700">
                      Icon image {requiresImage ? '*' : ''}
                    </label>
                    {selectedFile && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setImageError(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-xs font-semibold text-[#3355FF] hover:underline cursor-pointer"
                      >
                        {category?.categoryImagePath ? 'Keep existing' : 'Remove'}
                      </button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={handleImageChange}
                    className="hidden"
                    id="category-image-upload"
                  />

                  <div className="flex flex-wrap items-center gap-4">
                    <label
                      htmlFor="category-image-upload"
                      className={`w-24 h-24 rounded-2xl border-2 border-dashed overflow-hidden flex items-center justify-center cursor-pointer transition-colors flex-shrink-0 ${imageError
                        ? 'border-red-400 bg-red-50/40 text-red-600'
                        : displayedImageUrl
                          ? 'border-[#DCE3FF] bg-[#F0EEE7]'
                          : 'border-[#C7D2FE] bg-[#EEF2FF] text-[#3355FF] hover:border-[#3355FF]'
                        }`}
                    >
                      {displayedImageUrl ? (
                        <img
                          src={displayedImageUrl}
                          alt={trimmedName || 'Category icon'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                        </svg>
                      )}
                    </label>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl border-[#E4E1D8] text-[#16181C] font-semibold px-4 py-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                      <span>{displayedImageUrl ? 'Replace image' : 'Upload image'}</span>
                    </Button>
                  </div>

                  {imageError && <p className="text-xs text-red-500 font-medium">{imageError}</p>}
                  <p className="text-xs text-[#83887B] m-0">JPG, JPEG or PNG up to 5 MB.</p>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F4F6FF] border border-[#DCE3FF] text-xs sm:text-[13px] text-[#3355FF]">
                  <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                  </svg>
                  <span className="leading-relaxed">
                    No image needed — only parent categories show an icon, while subcategories appear as links under their parent in the store menu.
                  </span>
                </div>
              )}

              <div className="pt-4 border-t border-[#E9E6DD] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#16181C] m-0">Active</p>
                  <p className="text-xs text-[#83887B] mt-0.5 m-0">Visible in the store menu.</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isActiveValue}
                  aria-label="Toggle category visibility"
                  onClick={() => setValue('isActive', !isActiveValue)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer ${isActiveValue ? 'bg-[#109856]' : 'bg-neutral-300'
                    }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${isActiveValue ? 'translate-x-[23px]' : 'translate-x-[3px]'
                      }`}
                  />
                </button>
              </div>
            </section>
          </div>

          <div className="lg:col-span-4 lg:sticky lg:top-6">
            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
              <div>
                <h2 className="text-base font-bold text-[#16181C] m-0">Menu preview</h2>
                <p className="text-xs text-[#83887B] mt-1 m-0">How it appears in the store menu.</p>
              </div>

              {isTopLevel ? (
                <div className="border border-[#E9E6DD] rounded-xl p-5 flex flex-col items-center justify-center gap-3 text-center">
                  <div className="w-12 h-12 rounded-xl bg-[#EAEEFF] text-[#3355FF] overflow-hidden flex items-center justify-center font-bold text-base">
                    {displayedImageUrl ? (
                      <img
                        src={displayedImageUrl}
                        alt={trimmedName || 'Menu icon'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{trimmedName ? trimmedName[0].toUpperCase() : '?'}</span>
                    )}
                  </div>
                  <p
                    className={`text-sm font-semibold m-0 ${trimmedName ? 'text-[#16181C]' : 'text-[#83887B]'
                      }`}
                  >
                    {trimmedName || 'Category name'}
                  </p>
                </div>
              ) : (
                <div className="border border-[#E9E6DD] rounded-xl p-4 space-y-1.5">
                  <p className="text-[11px] font-bold tracking-wider uppercase text-[#83887B] m-0">
                    {selectedParent?.categoryName || 'Parent'}
                  </p>
                  <p
                    className={`text-sm font-medium m-0 ${trimmedName ? 'text-[#16181C]' : 'text-[#83887B]'
                      }`}
                  >
                    {trimmedName || 'Category name'}
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>

        <div className="bg-white border border-[#E9E6DD] rounded-2xl px-5 py-4 sm:px-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
          <p className="text-xs text-[#83887B] m-0">
            Fields marked with <span className="text-[#16181C] font-semibold">*</span> are required.
          </p>

          <div className="flex items-center justify-end gap-3 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => navigate('/admin/categories')}
              className="flex-1 sm:flex-initial rounded-xl border-[#E4E1D8] text-[#16181C] px-5 py-2.5 text-sm font-semibold"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="primary"
              isLoading={isSubmitting}
              className="flex-1 sm:flex-initial bg-[#3355FF] hover:bg-[#2544DD] text-white rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              {!isSubmitting && (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.3" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              )}
              <span>{isEditMode ? 'Save changes' : 'Add category'}</span>
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default AdminCategoryForm;
