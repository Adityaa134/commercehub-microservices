export function OrdersSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50/60 py-8 sm:py-10 animate-pulse">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-8 w-44 bg-gray-200 rounded-xl mb-7" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-7 space-y-6">
              <div className="h-5 w-24 bg-gray-200 rounded-lg" />

              <div className="space-y-3">
                <div className="h-3.5 w-28 bg-gray-200 rounded-md mb-2" />
                <div className="h-4 w-24 bg-gray-100 rounded-md" />
                <div className="h-4 w-20 bg-gray-100 rounded-md" />
                <div className="h-4 w-20 bg-gray-100 rounded-md" />
              </div>

              <div className="space-y-3 pt-2 border-t border-gray-100">
                <div className="h-3.5 w-24 bg-gray-200 rounded-md mb-2" />
                <div className="h-4 w-28 bg-gray-100 rounded-md" />
                <div className="h-4 w-24 bg-gray-100 rounded-md" />
                <div className="h-4 w-20 bg-gray-100 rounded-md" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-9 space-y-6">
            <div className="h-4 w-20 bg-gray-200 rounded-md" />

            {[1, 2, 3].map((key) => (
              <div
                key={key}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
              >
                <div className="bg-gray-50/70 border-b border-gray-100 px-6 py-4 sm:px-7 sm:py-4.5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-8 sm:gap-10">
                    <div className="space-y-1.5">
                      <div className="h-3 w-20 bg-gray-200 rounded" />
                      <div className="h-4 w-24 bg-gray-200 rounded" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-3 w-14 bg-gray-200 rounded" />
                      <div className="h-4 w-16 bg-gray-200 rounded" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-3 w-16 bg-gray-200 rounded" />
                      <div className="h-4 w-24 bg-gray-200 rounded" />
                    </div>
                  </div>

                  <div>
                    <div className="h-4 w-28 bg-gray-200 rounded ml-auto" />
                  </div>
                </div>

                <div className="p-6 sm:p-7">
                  <div className="h-4 w-24 bg-gray-200 rounded-md mb-5" />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                    <div className="space-y-4 flex-1">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gray-200 flex-shrink-0" />
                        <div className="space-y-2 flex-1 max-w-sm">
                          <div className="h-4 w-3/4 bg-gray-200 rounded" />
                          <div className="h-3 w-1/3 bg-gray-100 rounded" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-row sm:flex-col gap-3 sm:w-48">
                      <div className="h-11 flex-1 bg-gray-200 rounded-xl" />
                      <div className="h-11 flex-1 bg-gray-100 rounded-xl" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default OrdersSkeleton;
