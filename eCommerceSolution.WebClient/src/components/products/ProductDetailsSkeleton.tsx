export function ProductDetailsSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50/60 py-8 sm:py-10 animate-pulse">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-6">
            <div className="aspect-square bg-gray-200 rounded-3xl w-full" />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="h-4 w-20 bg-gray-200 rounded-md" />
            <div className="h-8 w-3/4 bg-gray-200 rounded-xl" />

            <div className="flex items-center gap-3">
              <div className="h-6 w-14 bg-gray-200 rounded-md" />
              <div className="h-4 w-24 bg-gray-200 rounded-md" />
            </div>

            <div className="h-8 w-28 bg-gray-200 rounded-lg" />
            <div className="h-4 w-24 bg-gray-200 rounded-md" />
            <div className="h-14 w-full bg-gray-200 rounded-xl" />

            <div className="space-y-2 pt-2">
              <div className="h-3 w-16 bg-gray-200 rounded" />
              <div className="h-10 w-28 bg-gray-200 rounded-xl" />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <div className="h-12 flex-1 bg-gray-200 rounded-xl" />
              <div className="h-12 w-12 bg-gray-200 rounded-xl" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8 space-y-4">
          <div className="h-6 w-44 bg-gray-200 rounded-lg" />
          <div className="space-y-2">
            <div className="h-4 w-full bg-gray-100 rounded" />
            <div className="h-4 w-5/6 bg-gray-100 rounded" />
            <div className="h-4 w-3/4 bg-gray-100 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailsSkeleton;
