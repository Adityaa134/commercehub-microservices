import Button from '../../common/Button';

export interface CheckoutSummaryProps {
  totalPrice: number;
  totalItems?: number;
  currentStep?: 'address' | 'review';
  isActionDisabled?: boolean;
  isPlacingOrder?: boolean;
  onProceed?: () => void;
  title?: string;
}

export function CheckoutSummary({
  totalPrice,
  totalItems,
  currentStep = 'review',
  isActionDisabled = false,
  isPlacingOrder = false,
  onProceed,
  title = 'Order summary',
}: CheckoutSummaryProps) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 sm:p-6 sticky top-6">
      <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-4 sm:mb-5">
        {title}
      </h2>

      <div className="space-y-3.5 text-xs sm:text-sm">
        <div className="flex justify-between items-center text-gray-600">
          <span>
            Subtotal{typeof totalItems === 'number' ? ` (${totalItems} items)` : ''}
          </span>
          <span className="font-semibold text-gray-900">
            &#8377;{Number(totalPrice || 0).toLocaleString('en-IN')}
          </span>
        </div>

        <div className="flex justify-between items-center text-gray-600">
          <div className="flex items-center gap-2">
            <svg
              className="w-4 h-4 text-emerald-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
              />
            </svg>
            <span>Delivery charge</span>
          </div>
          <span className="font-semibold text-emerald-600">Free</span>
        </div>

        <div className="border-t border-gray-100 pt-3.5 flex justify-between items-center">
          <span className="text-sm sm:text-base font-bold text-gray-900">
            Total
          </span>
          <span className="text-lg sm:text-xl font-bold text-gray-900">
            &#8377;{Number(totalPrice || 0).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {onProceed && (
        <div className="mt-5 sm:mt-6">
          <Button
            type="button"
            variant="primary"
            isLoading={isPlacingOrder}
            disabled={isActionDisabled || isPlacingOrder}
            onClick={onProceed}
            className="w-full py-3.5 rounded-xl text-sm font-semibold shadow-sm"
          >
            {isPlacingOrder ? (
              <span>Placing order...</span>
            ) : currentStep === 'address' ? (
              <>
                <span>Deliver to this address</span>
                <span>&rarr;</span>
              </>
            ) : (
              <span>
                Place order &middot; &#8377;{Number(totalPrice || 0).toLocaleString('en-IN')}
              </span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

export default CheckoutSummary;
