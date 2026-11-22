import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AddressResponse, AddressType } from '../../../types/address.types';
import { CartItemResponse } from '../../../types/cart.types';

export interface OrderReviewStepProps {
  selectedAddress: AddressResponse;
  items: CartItemResponse[];
  onChangeAddress: () => void;
}

export function OrderReviewStep({
  selectedAddress,
  items,
  onChangeAddress,
}: OrderReviewStepProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handleImageError = (productId: string) => {
    setFailedImages((prev) => ({ ...prev, [productId]: true }));
  };

  const typeLabel =
    typeof selectedAddress.type === 'string'
      ? selectedAddress.type.toUpperCase()
      : selectedAddress.type === AddressType.Work
      ? 'WORK'
      : 'HOME';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Review your order
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          Check your delivery address and items before confirming.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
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
              Delivering to
            </h2>
          </div>

          <button
            type="button"
            onClick={onChangeAddress}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
            <span>Change</span>
          </button>
        </div>

        <div className="pl-10">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-bold text-sm text-gray-900">
              {selectedAddress.fullName}
            </span>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-gray-100 text-gray-700 uppercase tracking-wide">
              {typeLabel}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-1">
            {selectedAddress.addressLine1}
            {selectedAddress.addressLine2 ? `, ${selectedAddress.addressLine2}` : ''}
            {selectedAddress.landmark ? `, Near ${selectedAddress.landmark}` : ''}
            {`, ${selectedAddress.city}, ${selectedAddress.state} – ${selectedAddress.pinCode}`}
          </p>

          <p className="text-xs text-gray-500 font-medium">
            Mobile: +91 {selectedAddress.phoneNumber}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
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
              Items ({items.reduce((sum, i) => sum + i.quantity, 0)})
            </h2>
          </div>

          <Link
            to="/cart"
            className="text-xs sm:text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
          >
            Edit cart
          </Link>
        </div>

        <div className="divide-y divide-gray-100">
          {items.map((item) => {
            const hasValidImage =
              item.productImagePath && !failedImages[item.productId];

            return (
              <div
                key={item.productId}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {hasValidImage ? (
                      <img
                        src={item.productImagePath!}
                        alt={item.productName}
                        onError={() => handleImageError(item.productId)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-bold text-blue-600 text-sm">
                        {item.productName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-semibold text-gray-900 truncate">
                      {item.productName}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Qty {item.quantity}
                    </p>
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  <span className="text-xs sm:text-sm font-bold text-gray-900">
                    &#8377;{item.totalPrice.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default OrderReviewStep;
