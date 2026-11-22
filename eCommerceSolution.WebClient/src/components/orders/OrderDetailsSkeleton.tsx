export function OrderDetailsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50/60 py-8 sm:py-10 animate-pulse">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
        <div>
          <div className="h-4 w-24 bg-gray-200 rounded mb-4" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="h-8 w-56 bg-gray-200 rounded-xl" />
                <div className="h-6 w-20 bg-gray-200 rounded-full" />
              </div>
              <div className="h-4 w-44 bg-gray-100 rounded" />
            </div>

            <div className="flex items-center gap-3">
              <div className="h-11 w-32 bg-gray-100 rounded-xl" />
              <div className="h-11 w-28 bg-gray-200 rounded-xl" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="h-4 w-36 bg-gray-200 rounded" />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((step) => (
              <div key={step} className="flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-gray-200" />
                <div className="h-4 w-16 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gray-200" />
                <div className="h-5 w-28 bg-gray-200 rounded" />
              </div>

              <div className="space-y-4 divide-y divide-gray-100">
                {[1, 2].map((item) => (
                  <div key={item} className="pt-4 first:pt-0 flex items-center justify-between gap-5">
                    <div className="flex items-center gap-4 flex-1">
                      <div className="w-16 h-16 rounded-xl bg-gray-200 flex-shrink-0" />
                      <div className="space-y-2 flex-1">
                        <div className="h-4 w-48 bg-gray-200 rounded" />
                        <div className="h-3 w-28 bg-gray-100 rounded" />
                      </div>
                    </div>
                    <div className="h-5 w-20 bg-gray-200 rounded" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-full bg-gray-200" />
                <div className="h-5 w-36 bg-gray-200 rounded" />
              </div>

              <div className="pl-10 space-y-2">
                <div className="h-4 w-32 bg-gray-200 rounded" />
                <div className="h-3.5 w-full bg-gray-100 rounded" />
                <div className="h-3.5 w-40 bg-gray-100 rounded" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-4">
              <div className="h-5 w-32 bg-gray-200 rounded mb-4" />
              <div className="flex justify-between py-1">
                <div className="h-4 w-20 bg-gray-100 rounded" />
                <div className="h-4 w-16 bg-gray-200 rounded" />
              </div>
              <div className="flex justify-between py-1">
                <div className="h-4 w-28 bg-gray-100 rounded" />
                <div className="h-4 w-12 bg-gray-200 rounded" />
              </div>
              <div className="border-t border-gray-100 pt-3 flex justify-between">
                <div className="h-5 w-16 bg-gray-200 rounded" />
                <div className="h-6 w-24 bg-gray-200 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrderDetailsSkeleton;
