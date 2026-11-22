export interface CheckoutStepperProps {
  currentStep: 'address' | 'review';
}

export function CheckoutStepper({ currentStep }: CheckoutStepperProps) {
  const isReview = currentStep === 'review';

  return (
    <div className="w-full max-w-xl mx-auto py-6 px-4">
      <div className="relative flex items-center justify-between">
        <div className="absolute left-[20%] right-[20%] top-4 -translate-y-1/2 h-0.5 bg-gray-200 -z-0">
          <div
            className={`h-full transition-all duration-300 ${
              isReview ? 'w-full bg-emerald-500' : 'w-0 bg-transparent'
            }`}
          />
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
              isReview
                ? 'bg-emerald-500 text-white'
                : 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
            }`}
          >
            {isReview ? (
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              '1'
            )}
          </div>
          <span
            className={`text-xs sm:text-sm font-semibold mt-2 ${
              isReview ? 'text-gray-700' : 'text-gray-900'
            }`}
          >
            Address
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-colors ${
              isReview
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-white border-2 border-gray-300 text-gray-500'
            }`}
          >
            2
          </div>
          <span
            className={`text-xs sm:text-sm font-medium mt-2 ${
              isReview ? 'text-gray-900 font-semibold' : 'text-gray-500'
            }`}
          >
            Review order
          </span>
        </div>
      </div>
    </div>
  );
}

export default CheckoutStepper;
