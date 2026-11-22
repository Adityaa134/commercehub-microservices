import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store';
import { clearCart } from '../../store/slices/cartSlice';
import addressService from '../../services/addressService';
import orderService from '../../services/orderService';
import { AddressResponse, AddAddressRequest } from '../../types/address.types';
import { OrderResponse, OrderAddRequest } from '../../types/order.types';
import Spinner from '../../components/common/Spinner';
import {
  CheckoutStepper,
  AddressSelector,
  OrderReviewStep,
  OrderSuccess,
  CheckoutSummary,
} from '../../components';

export function CheckoutPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { items, cartTotal, totalItems, isInitialized } = useSelector((state: RootState) => state.cart);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  const [currentStep, setCurrentStep] = useState<'address' | 'review' | 'success'>('address');
  const [addresses, setAddresses] = useState<AddressResponse[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [isLoadingAddresses, setIsLoadingAddresses] = useState<boolean>(true);
  const [isPlacingOrder, setIsPlacingOrder] = useState<boolean>(false);
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized) return;

    if (!isAuthenticated) {
      navigate('/login?redirect=/checkout');
      return;
    }

    if (currentStep === 'address' && items.length === 0 && !placedOrder) {
      navigate('/cart');
      return;
    }
  }, [isAuthenticated, items.length, isInitialized, currentStep, placedOrder, navigate]);

  useEffect(() => {
    const fetchAddresses = async () => {
      try {
        setIsLoadingAddresses(true);
        const data = await addressService.getUserAddresses();
        setAddresses(data);
        if (data.length > 0) {
          const defaultAddress = data.find((a) => a.isDefault) || data[0];
          setSelectedAddressId(defaultAddress.addressId);
        }
      } catch {
        setAddresses([]);
      } finally {
        setIsLoadingAddresses(false);
      }
    };

    if (isAuthenticated) {
      fetchAddresses();
    }
  }, [isAuthenticated]);

  const handleSelectAddress = (addressId: string) => {
    setSelectedAddressId(addressId);
  };

  const handleAddAddress = async (request: AddAddressRequest) => {
    const newAddress = await addressService.addAddress(request);
    setAddresses((prev) => [newAddress, ...prev]);
    setSelectedAddressId(newAddress.addressId);
  };

  const handleProceed = () => {
    if (currentStep === 'address') {
      if (!selectedAddressId) return;
      setCurrentStep('review');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (currentStep === 'review') {
      handlePlaceOrder();
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId || isPlacingOrder) return;

    try {
      setIsPlacingOrder(true);
      setOrderError(null);

      const orderRequest: OrderAddRequest = {
        addressId: selectedAddressId,
        orderItems: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      };

      const createdOrder = await orderService.createOrder(orderRequest);

      setPlacedOrder(createdOrder);
      setCurrentStep('success');

      dispatch(clearCart());
      localStorage.removeItem('commercehub_guest_cart');

      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setOrderError('Failed to place your order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const selectedAddress = addresses.find((a) => a.addressId === selectedAddressId) || null;

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-gray-50/60 py-16 flex items-center justify-center">
        <Spinner size="lg" className="text-blue-600" />
      </div>
    );
  }

  if (currentStep === 'success' && placedOrder) {
    return (
      <div className="min-h-screen bg-gray-50/60 py-8">
        <OrderSuccess order={placedOrder} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50/60 py-6 sm:py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <CheckoutStepper currentStep={currentStep === 'review' ? 'review' : 'address'} />

        {orderError && (
          <div className="max-w-xl mx-auto mb-6 p-4 rounded-xl bg-red-50 text-red-700 text-sm border border-red-100 flex items-center justify-between">
            <span>{orderError}</span>
            <button
              type="button"
              onClick={() => setOrderError(null)}
              className="text-red-500 font-bold ml-3"
            >
              &times;
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mt-4">
          <div className="lg:col-span-8">
            {currentStep === 'address' ? (
              <AddressSelector
                addresses={addresses}
                selectedAddressId={selectedAddressId}
                onSelectAddress={handleSelectAddress}
                onAddAddress={handleAddAddress}
                isLoading={isLoadingAddresses}
              />
            ) : (
              selectedAddress && (
                <OrderReviewStep
                  selectedAddress={selectedAddress}
                  items={items}
                  onChangeAddress={() => setCurrentStep('address')}
                />
              )
            )}
          </div>

          <div className="lg:col-span-4">
            <CheckoutSummary
              currentStep={currentStep === 'review' ? 'review' : 'address'}
              totalItems={totalItems}
              totalPrice={cartTotal}
              isActionDisabled={!selectedAddressId || isLoadingAddresses}
              isPlacingOrder={isPlacingOrder}
              onProceed={handleProceed}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default CheckoutPage;
