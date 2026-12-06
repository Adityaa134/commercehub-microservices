import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { addItem, updateQuantity, removeItem } from '../../store/slices/cartSlice';
import { toggleWishlistId } from '../../store/slices/wishlistSlice';
import productService from '../../services/productService';
import cartService from '../../services/cartService';
import wishlistService from '../../services/wishlistService';
import { ProductResponse } from '../../types/product.types';
import {
  CartItemAddRequest,
  CartItemUpdateRequest,
  CartItemResponse,
} from '../../types/cart.types';
import Button from '../common/Button';
import ProductRatings from './ProductRatings';
import ProductDetailsSkeleton from './ProductDetailsSkeleton';

const GUEST_CART_STORAGE_KEY = 'commercehub_guest_cart';
const MAX_ITEM_LIMIT = 5;

function saveGuestCart(items: CartItemResponse[]): void {
  try {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function ProductDetails() {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const cartItems = useSelector((state: RootState) => state.cart.items);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const wishlistIds = useSelector((state: RootState) => state.wishlist.productIds);

  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);
  const [productError, setProductError] = useState<string | null>(null);

  const [imageError, setImageError] = useState(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [isUpdatingCart, setIsUpdatingCart] = useState(false);

  const [shouldLoadReviews, setShouldLoadReviews] = useState(false);
  const reviewsContainerRef = useRef<HTMLDivElement | null>(null);

  const isWishlisted = productId ? wishlistIds.includes(productId) : false;
  const cartItem = cartItems.find((item) => item.productId === productId);
  const isInCart = Boolean(cartItem);

  const maxAllowedQuantity = Math.min(
    product?.quantityInStock ?? MAX_ITEM_LIMIT,
    MAX_ITEM_LIMIT
  );

  useEffect(() => {
    if (!productId) {
      setProductError('Product not found.');
      setIsLoadingProduct(false);
      return;
    }

    const fetchProduct = async () => {
      setIsLoadingProduct(true);
      setProductError(null);
      try {
        const data = await productService.getProductById(productId);
        setProduct(data);
        const existingInCart = cartItems.find((i) => i.productId === productId);
        if (existingInCart) {
          setSelectedQuantity(existingInCart.quantity);
        } else {
          setSelectedQuantity(1);
        }
      } catch (err: any) {
        setProductError(
          err.response?.data?.message || 'Failed to load product details.'
        );
      } finally {
        setIsLoadingProduct(false);
      }
    };

    fetchProduct();
  }, [productId]);

  useEffect(() => {
    if (cartItem) {
      setSelectedQuantity(cartItem.quantity);
    }
  }, [cartItem]);

  useEffect(() => {
    if (shouldLoadReviews || !reviewsContainerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setShouldLoadReviews(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' }
    );

    observer.observe(reviewsContainerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [shouldLoadReviews, product]);

  const handleScrollToReviews = () => {
    setShouldLoadReviews(true);
    reviewsContainerRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleWishlistClick = async () => {
    if (!product) return;
    dispatch(toggleWishlistId(product.productId));
    try {
      await wishlistService.toggleWishlist(product.productId);
    } catch {
      dispatch(toggleWishlistId(product.productId));
    }
  };

  const handleQuantityDecrement = () => {
    if (selectedQuantity > 1) {
      setSelectedQuantity((prev) => prev - 1);
    }
  };

  const handleQuantityIncrement = () => {
    if (selectedQuantity < maxAllowedQuantity) {
      setSelectedQuantity((prev) => prev + 1);
    }
  };

  const handleRemove = async () => {
    if (!product) return;
    setIsUpdatingCart(true);
    try {
      if (isAuthenticated) {
        await cartService.removeItemFromCart(product.productId);
        dispatch(removeItem(product.productId));
      } else {
        dispatch(removeItem(product.productId));
        saveGuestCart(cartItems.filter((i) => i.productId !== product.productId));
      }
    } catch (err) {
      console.error('Failed to remove item:', err);
    } finally {
      setIsUpdatingCart(false);
    }
  };

  const handleUpdateQuantity = async (newQuantity: number) => {
    if (!product || isUpdatingCart) return;
    if (newQuantity <= 0) {
      return handleRemove();
    }
    if (newQuantity > maxAllowedQuantity) {
      return;
    }

    setIsUpdatingCart(true);
    try {
      if (isAuthenticated) {
        const updateRequest: CartItemUpdateRequest = {
          productId: product.productId,
          quantity: newQuantity,
        };
        const updatedItem = await cartService.updateCartItemQuantity(updateRequest);
        dispatch(updateQuantity(updatedItem));
      } else {
        const updatedItem: CartItemResponse = {
          productId: product.productId,
          productName: product.productName,
          productImagePath: product.productImagePath || null,
          quantity: newQuantity,
          unitPrice: product.unitPrice,
          totalPrice: Math.round(newQuantity * product.unitPrice * 100) / 100,
        };
        dispatch(updateQuantity(updatedItem));
        saveGuestCart(
          cartItems.map((i) => (i.productId === product.productId ? updatedItem : i))
        );
      }
    } catch (err) {
      console.error('Failed to update quantity:', err);
    } finally {
      setIsUpdatingCart(false);
    }
  };

  const handleAddToCart = async () => {
    if (!product || isUpdatingCart) return;
    setIsUpdatingCart(true);
    try {
      if (isAuthenticated) {
        const addRequest: CartItemAddRequest = {
          productId: product.productId,
          quantity: selectedQuantity,
        };
        const res = await cartService.addItemToCart(addRequest);
        dispatch(addItem(res));
      } else {
        const newItem: CartItemResponse = {
          productId: product.productId,
          productName: product.productName,
          productImagePath: product.productImagePath || null,
          quantity: selectedQuantity,
          unitPrice: product.unitPrice,
          totalPrice: Math.round(selectedQuantity * product.unitPrice * 100) / 100,
        };
        dispatch(addItem(newItem));
        saveGuestCart([...cartItems, newItem]);
      }
    } catch (err) {
      console.error('Failed to add to cart:', err);
    } finally {
      setIsUpdatingCart(false);
    }
  };

  const handleCartButtonClick = () => {
    if (isInCart) {
      handleUpdateQuantity(selectedQuantity);
    } else {
      handleAddToCart();
    }
  };

  if (isLoadingProduct) {
    return <ProductDetailsSkeleton />;
  }

  if (productError || !product) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center px-4">
        <div className="bg-white border border-[#E9E6DD] rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-[#16181C]">Product Unavailable</h2>
          <p className="text-sm text-[#83887B]">
            {productError || 'We could not find the product you were looking for.'}
          </p>
          <Button
            variant="primary"
            onClick={() => navigate('/products')}
            className="w-full h-10 rounded-xl bg-[#3355FF] text-white font-semibold text-sm cursor-pointer"
          >
            Browse Products
          </Button>
        </div>
      </div>
    );
  }

  const isOutOfStock = product.quantityInStock === 0;

  return (
    <div className="min-h-screen bg-[#FBFBFA] py-8 sm:py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-6">
            <div className="relative aspect-square bg-[#F0EEE7] border border-[#E9E6DD] rounded-3xl overflow-hidden flex items-center justify-center shadow-xs">
              {!imageError && product.productImagePath ? (
                <img
                  src={product.productImagePath}
                  alt={product.productName}
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-6xl sm:text-7xl font-bold text-[#3355FF] select-none">
                  {product.productName[0]?.toUpperCase() || 'P'}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="space-y-2.5">
              <span className="text-xs sm:text-sm font-bold text-[#3355FF] tracking-wider uppercase select-none">
                {product.categoryName || 'GENERAL'}
              </span>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[#16181C] tracking-tight leading-snug">
                {product.productName}
              </h1>

              <div
                onClick={handleScrollToReviews}
                className="flex items-center gap-2 cursor-pointer group w-fit select-none"
              >
                <span className="inline-flex items-center gap-1 bg-[#15803D] text-white text-xs sm:text-sm font-bold px-2 py-0.5 rounded-md">
                  <span>{(product.averageRating || 0).toFixed(1)}</span>
                  <span className="text-[11px]">★</span>
                </span>
                <span className="text-xs sm:text-sm text-[#83887B] group-hover:text-[#16181C] group-hover:underline transition-colors">
                  {(product.totalRatings || 0).toLocaleString('en-IN')} ratings
                </span>
              </div>
            </div>

            <div className="text-3xl sm:text-4xl font-bold text-[#16181C]">
              ₹{product.unitPrice.toLocaleString('en-IN')}
            </div>

            {isOutOfStock ? (
              <div className="flex items-center gap-2 text-sm font-semibold text-[#DC2626]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />
                <span>Currently out of stock</span>
              </div>
            ) : product.quantityInStock <= 5 ? (
              <div className="flex items-center gap-2 text-sm font-semibold text-[#EA580C]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />
                <span>Only {product.quantityInStock} left in stock</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
                <span>In stock</span>
              </div>
            )}

            {product.description && (
              <p className="text-sm sm:text-base text-[#6B7280] leading-relaxed line-clamp-3">
                {product.description}
              </p>
            )}

            {!isOutOfStock && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold text-[#83887B] uppercase tracking-wider select-none">
                  Quantity
                </span>

                <div className="flex items-center border border-[#E9E6DD] rounded-xl w-fit bg-white p-1">
                  <button
                    type="button"
                    onClick={handleQuantityDecrement}
                    disabled={selectedQuantity <= 1}
                    className="w-8 h-8 flex items-center justify-center text-[#16181C] hover:bg-[#F0EEE7] rounded-lg transition-colors font-bold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    —
                  </button>
                  <span className="w-10 text-center font-semibold text-sm text-[#16181C] select-none">
                    {selectedQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={handleQuantityIncrement}
                    disabled={selectedQuantity >= maxAllowedQuantity}
                    className="w-8 h-8 flex items-center justify-center text-[#16181C] hover:bg-[#F0EEE7] rounded-lg transition-colors font-bold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              {isOutOfStock ? (
                <button
                  type="button"
                  disabled
                  className="flex-1 h-12 rounded-xl bg-[#E9E6DD] text-[#83887B] font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                    />
                  </svg>
                  <span>Out of stock</span>
                </button>
              ) : (
                <Button
                  variant="none"
                  isLoading={isUpdatingCart}
                  disabled={isUpdatingCart}
                  onClick={handleCartButtonClick}
                  className="flex-1 h-12 rounded-xl bg-[#3355FF] hover:bg-[#2544DD] text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  {!isUpdatingCart && (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
                      />
                    </svg>
                  )}
                  <span>
                    {isInCart
                      ? selectedQuantity !== cartItem?.quantity
                        ? 'Update cart'
                        : 'In cart'
                      : 'Add to cart'}
                  </span>
                </Button>
              )}

              {isAuthenticated && (
                <button
                  type="button"
                  onClick={handleWishlistClick}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="w-12 h-12 rounded-xl border border-[#E9E6DD] bg-white flex items-center justify-center cursor-pointer hover:bg-[#F9F8F6] transition-colors shadow-2xs"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill={isWishlisted ? '#16181C' : 'none'}
                    stroke="#16181C"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                    />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white border border-[#E9E6DD] rounded-2xl p-6 sm:p-8 space-y-4 shadow-xs">
          <h2 className="text-lg sm:text-xl font-bold text-[#16181C]">About this product</h2>
          <p className="text-sm sm:text-base text-[#4A4E57] leading-relaxed whitespace-pre-line">
            {product.description || 'No additional details provided for this product.'}
          </p>
        </div>

        <div ref={reviewsContainerRef}>
          <ProductRatings productId={product.productId} isEnabled={shouldLoadReviews} />
        </div>
      </div>
    </div>
  );
}

export default ProductDetails;
