import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import {
  useAddProductMutation,
  useUpdateProductMutation,
  useUpdateProductStatusMutation,
} from '../../store/slices/productApiSlice';
import productService from '../../services/productService';
import { ProductResponse } from '../../types/product.types';
import Button from '../common/Button';
import Input from '../common/Input';
import Spinner from '../common/Spinner';

interface ProductFormValues {
  productName: string;
  categoryId: string;
  unitPrice: string;
  quantityInStock: string;
  description: string;
  isActive: boolean;
}

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_NAME_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 500;

export function AdminProductForm() {
  const { productId } = useParams<{ productId?: string }>();
  const isEditMode = Boolean(productId);
  const navigate = useNavigate();
  const categories = useSelector((state: RootState) => state.categories.items);

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(isEditMode);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [addProduct] = useAddProductMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [updateProductStatus] = useUpdateProductStatusMutation();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    defaultValues: {
      productName: '',
      categoryId: '',
      unitPrice: '',
      quantityInStock: '',
      description: '',
      isActive: true,
    },
  });

  const descriptionValue = watch('description') || '';
  const isActiveValue = watch('isActive');

  useEffect(() => {
    if (!productId) return;

    const fetchProduct = async () => {
      setIsLoadingProduct(true);
      setLoadError(null);
      try {
        const data = await productService.getProductByIdAdmin(productId);
        setProduct(data);
        reset({
          productName: data.productName,
          categoryId: data.categoryId,
          unitPrice: String(data.unitPrice),
          quantityInStock: String(data.quantityInStock),
          description: data.description,
          isActive: data.isActive,
        });
      } catch (err: any) {
        setLoadError(err?.response?.data?.message || 'Failed to load product details.');
      } finally {
        setIsLoadingProduct(false);
      }
    };

    fetchProduct();
  }, [productId, reset]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.includes('.') ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase() : '';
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
      const fieldMap: Record<string, keyof ProductFormValues> = {
        ProductName: 'productName',
        CategoryId: 'categoryId',
        UnitPrice: 'unitPrice',
        QuantityInStock: 'quantityInStock',
        Description: 'description',
      };

      Object.entries(backendErrors).forEach(([key, messages]) => {
        if (!messages?.length) return;
        if (key === 'ProductImage') {
          setImageError(messages[0]);
        } else if (fieldMap[key]) {
          setError(fieldMap[key], { message: messages[0] });
        }
      });
      return;
    }

    setError('root', {
      message: err?.response?.data?.message || (isEditMode ? 'Failed to update product.' : 'Failed to add product.'),
    });
  };

  const onSubmit = async (values: ProductFormValues) => {
    if (!isEditMode && !selectedFile) {
      setImageError('Product Image is required');
      return;
    }

    const formData = new FormData();
    formData.append('ProductName', values.productName.trim());
    formData.append('Description', values.description.trim());
    formData.append('UnitPrice', values.unitPrice);
    formData.append('CategoryId', values.categoryId);
    formData.append('QuantityInStock', values.quantityInStock);

    try {
      if (!isEditMode) {
        formData.append('IsActive', String(values.isActive));
        formData.append('ProductImage', selectedFile!);
        await addProduct(formData).unwrap();
      } else if (productId && product) {
        if (selectedFile) {
          formData.append('ProductImage', selectedFile);
        }
        await updateProduct({ id: productId, data: formData }).unwrap();
        if (values.isActive !== product.isActive) {
          await updateProductStatus({ id: productId, data: { isActive: values.isActive } }).unwrap();
        }
      }

      navigate('/admin/products');
    } catch (err) {
      applyServerErrors(err);
    }
  };

  const displayedImageUrl = previewUrl || product?.productImagePath || null;

  if (isLoadingProduct) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-[#83887B]">
        <Spinner size="lg" className="text-[#3355FF]" />
        <p className="text-sm font-medium">Loading product details...</p>
      </div>
    );
  }

  if (isEditMode && loadError) {
    return (
      <div className="bg-white border border-[#E9E6DD] rounded-2xl p-8 text-center max-w-lg mx-auto">
        <p className="text-base font-semibold text-[#16181C] mb-1.5">{loadError}</p>
        <p className="text-sm text-[#83887B] mb-5">Go back to the products list and try again.</p>
        <Button type="button" variant="outline" onClick={() => navigate('/admin/products')}>
          Back to products
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5F5E5A] hover:text-[#16181C] transition-colors mb-3"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          <span>Products</span>
        </Link>

        <h1 className="text-2xl sm:text-[28px] font-bold text-[#16181C] tracking-tight m-0">
          {isEditMode ? 'Edit product' : 'Add product'}
        </h1>
        <p className="text-[13.5px] text-[#83887B] mt-1 m-0">
          {isEditMode
            ? `Editing ${product?.productName || 'product'}`
            : 'Fill in the details to list a new product in your store.'}
        </p>
      </div>

      {errors.root?.message && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium">
          {errors.root.message}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit, () => { if (!isEditMode && !selectedFile) setImageError('Product Image is required'); })} noValidate className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
              <h2 className="text-base font-bold text-[#16181C] m-0">Basic information</h2>

              <Input
                label="Product name *"
                type="text"
                placeholder="e.g. Halo Wireless Earbuds"
                error={errors.productName?.message}
                {...register('productName', {
                  required: 'Product Name is required',
                  validate: (v) => v.trim().length > 0 || 'Product Name is required',
                  maxLength: { value: MAX_NAME_LENGTH, message: `Product Name cannot exceed ${MAX_NAME_LENGTH} characters` },
                })}
              />

              <div className="space-y-1.5">
                <label htmlFor="product-category" className="block text-xs font-semibold tracking-wide text-neutral-700">
                  Category *
                </label>
                <select
                  id="product-category"
                  {...register('categoryId', { required: 'Product Category is required' })}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-sm bg-white text-neutral-900 border border-neutral-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 focus:outline-none transition-all ${
                    errors.categoryId ? '!border-red-500 !focus:ring-red-500/10' : ''
                  }`}
                >
                  <option value="">Select a category</option>
                  {categories.map((parent) =>
                    parent.subCategories?.length ? (
                      <optgroup key={parent.categoryId} label={parent.categoryName}>
                        {parent.subCategories.map((sub) => (
                          <option key={sub.categoryId} value={sub.categoryId}>{sub.categoryName}</option>
                        ))}
                      </optgroup>
                    ) : (
                      <option key={parent.categoryId} value={parent.categoryId}>{parent.categoryName}</option>
                    )
                  )}
                </select>
                {errors.categoryId ? (
                  <p className="text-xs text-red-500 font-medium">{errors.categoryId.message}</p>
                ) : (
                  <p className="text-xs text-[#83887B]">Products belong to a subcategory.</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Price (₹) *"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="4999"
                  error={errors.unitPrice?.message}
                  {...register('unitPrice', {
                    required: 'Product Price is required',
                    validate: (v) => (!Number.isNaN(Number(v)) && Number(v) >= 0.01) || 'Product Price must be greater than 0',
                  })}
                />

                <Input
                  label="Stock quantity *"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="24"
                  error={errors.quantityInStock?.message}
                  {...register('quantityInStock', {
                    required: 'Product Quantity is required',
                    validate: (v) =>
                      (!Number.isNaN(Number(v)) && Number.isInteger(Number(v)) && Number(v) >= 0) ||
                      'Enter stock as a whole number (0 or more)',
                  })}
                />
              </div>
            </section>

            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
              <h2 className="text-base font-bold text-[#16181C] m-0">Description</h2>

              <div className="space-y-1.5">
                <label htmlFor="product-description" className="block text-xs font-semibold tracking-wide text-neutral-700">
                  About this product *
                </label>
                <textarea
                  id="product-description"
                  rows={5}
                  placeholder="What is it, who is it for, what makes it good?"
                  {...register('description', {
                    required: 'Product Description is required',
                    validate: (v) => v.trim().length > 0 || 'Product Description is required',
                    maxLength: { value: MAX_DESCRIPTION_LENGTH, message: `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters` },
                  })}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-sm bg-white text-neutral-900 placeholder-neutral-400 border border-neutral-200/90 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 focus:outline-none transition-all resize-y ${
                    errors.description ? '!border-red-500 !focus:ring-red-500/10' : ''
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  {errors.description ? (
                    <p className="text-xs text-red-500 font-medium">{errors.description.message}</p>
                  ) : (
                    <span />
                  )}
                  <p className={`text-xs ${descriptionValue.length > MAX_DESCRIPTION_LENGTH ? 'text-red-500 font-semibold' : 'text-[#83887B]'}`}>
                    {descriptionValue.length}/{MAX_DESCRIPTION_LENGTH} characters
                  </p>
                </div>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#16181C] m-0">
                  Product image {isEditMode ? '' : '*'}
                </h2>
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
                    {isEditMode ? 'Keep existing' : 'Remove'}
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png"
                onChange={handleImageChange}
                className="hidden"
                id="product-image-upload"
              />

              {displayedImageUrl ? (
                <div className="space-y-3">
                  <div className="aspect-square w-full max-w-[240px] mx-auto rounded-xl overflow-hidden border border-[#E9E6DD] bg-[#F0EEE7]">
                    <img src={displayedImageUrl} alt={product?.productName || 'Product preview'} className="w-full h-full object-cover" />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-xl border-[#E4E1D8] text-[#16181C] font-semibold"
                  >
                    Replace image
                  </Button>
                </div>
              ) : (
                <label
                  htmlFor="product-image-upload"
                  className={`flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
                    imageError
                      ? 'border-red-400 bg-red-50/40 text-red-600'
                      : 'border-[#D6D3C9] hover:border-[#3355FF] hover:bg-[#F4F6FF]/50 text-[#5F5E5A]'
                  }`}
                >
                  <svg className="w-6 h-6 text-[#3355FF]" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                  <span className="text-sm font-semibold text-[#16181C]">Upload image</span>
                  <span className="text-xs text-[#83887B]">Click to browse from your device</span>
                </label>
              )}

              {imageError && <p className="text-xs text-red-500 font-medium">{imageError}</p>}
              <p className="text-xs text-[#83887B] m-0">JPG, JPEG or PNG up to 5 MB.</p>
            </section>

            <section className="bg-white border border-[#E9E6DD] rounded-2xl p-5 sm:p-6 space-y-3 shadow-sm">
              <h2 className="text-base font-bold text-[#16181C] m-0">Visibility</h2>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#16181C] m-0">Active</p>
                  <p className="text-xs text-[#83887B] mt-0.5 m-0">Customers can see and buy this product.</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isActiveValue}
                  aria-label="Toggle product visibility"
                  onClick={() => setValue('isActive', !isActiveValue)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    isActiveValue ? 'bg-[#109856]' : 'bg-neutral-300'
                  }`}
                >
                  <span
                    className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
                      isActiveValue ? 'translate-x-[23px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>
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
              onClick={() => navigate('/admin/products')}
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
              <span>{isEditMode ? 'Save changes' : 'Add product'}</span>
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default AdminProductForm;
