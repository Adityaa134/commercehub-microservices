import { useState, useEffect, useCallback, useRef } from 'react';
import ratingService from '../../services/ratingService';
import { RatingResponse, RatingSummaryResponse } from '../../types/rating.types';
import Spinner from '../common/Spinner';

interface ProductRatingsProps {
  productId: string;
  isEnabled: boolean;
}

export function ProductRatings({ productId, isEnabled }: ProductRatingsProps) {
  const [summary, setSummary] = useState<RatingSummaryResponse | null>(null);
  const [ratings, setRatings] = useState<RatingResponse[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [sortBy, setSortBy] = useState<'recent' | 'top' | 'lowest'>('recent');

  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [isLoadingRatings, setIsLoadingRatings] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const hasFetchedSummaryRef = useRef(false);
  const hasFetchedRatingsRef = useRef(false);

  const fetchSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    try {
      const data = await ratingService.getRatingSummary(productId);
      setSummary(data);
    } catch {
    } finally {
      setIsLoadingSummary(false);
    }
  }, [productId]);

  const fetchInitialRatings = useCallback(async (sort: string) => {
    setIsLoadingRatings(true);
    try {
      const result = await ratingService.getRatings(productId, {
        page: 1,
        limit: 6,
        sortBy: sort,
      });
      setRatings(result.items);
      setTotalCount(result.totalCount);
      setCurrentPage(1);
    } catch {
    } finally {
      setIsLoadingRatings(false);
    }
  }, [productId]);

  useEffect(() => {
    if (!isEnabled) return;

    if (!hasFetchedSummaryRef.current) {
      hasFetchedSummaryRef.current = true;
      fetchSummary();
    }

    if (!hasFetchedRatingsRef.current) {
      hasFetchedRatingsRef.current = true;
      fetchInitialRatings(sortBy);
    }
  }, [isEnabled, sortBy, fetchSummary, fetchInitialRatings]);

  const handleSortChange = async (newSort: 'recent' | 'top' | 'lowest') => {
    setSortBy(newSort);
    await fetchInitialRatings(newSort);
  };

  const handleLoadMore = async () => {
    if (isLoadingMore || ratings.length >= totalCount) return;
    const nextPage = currentPage + 1;
    setIsLoadingMore(true);
    try {
      const result = await ratingService.getRatings(productId, {
        page: nextPage,
        limit: 6,
        sortBy,
      });
      setRatings((prev) => [...prev, ...result.items]);
      setCurrentPage(nextPage);
      setTotalCount(result.totalCount);
    } catch {
    } finally {
      setIsLoadingMore(false);
    }
  };

  const getPercentage = (star: number): number => {
    if (!summary?.starPercentages) return 0;
    const direct = summary.starPercentages[star];
    if (direct !== undefined) return direct;
    const stringKey = (summary.starPercentages as Record<string, number>)[star.toString()];
    return stringKey !== undefined ? stringKey : 0;
  };

  const formatReviewDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString;
      return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return dateString;
    }
  };

  if (!isEnabled || (isLoadingSummary && !summary)) {
    return (
      <div className="bg-white border border-[#E9E6DD] rounded-2xl p-6 sm:p-8 flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    );
  }

  const isNoReviews = !summary || summary.totalRatings === 0;

  return (
    <div className="bg-white border border-[#E9E6DD] rounded-2xl p-6 sm:p-8 space-y-8 shadow-xs">
      <h2 className="text-xl sm:text-2xl font-bold text-[#16181C]">Ratings & reviews</h2>

      {isNoReviews ? (
        <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shadow-2xs">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
              />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-[#16181C]">No reviews yet</h3>
            <p className="text-xs sm:text-sm text-[#83887B]">Bought this? Be the first to share what you think.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-4 flex flex-col items-start gap-1">
              <span className="text-5xl sm:text-6xl font-bold text-[#16181C] tracking-tight">
                {summary.averageRating.toFixed(1)}
              </span>

              <div className="flex items-center gap-1 my-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <svg
                    key={star}
                    className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
                    viewBox="0 0 20 20"
                    fill={star <= Math.round(summary.averageRating) ? '#FF8A3D' : 'none'}
                    stroke={star <= Math.round(summary.averageRating) ? '#FF8A3D' : '#D3D1C7'}
                    strokeWidth="1.5"
                  >
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                ))}
              </div>

              <span className="text-xs sm:text-sm text-[#83887B]">
                {summary.totalRatings.toLocaleString('en-IN')} ratings
              </span>
            </div>

            <div className="md:col-span-8 space-y-2.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const pct = getPercentage(star);
                return (
                  <div key={star} className="flex items-center gap-3 text-xs sm:text-sm">
                    <span className="w-7 font-medium text-[#16181C] flex items-center justify-end gap-0.5">
                      <span>{star}</span>
                      <span className="text-[#FF8A3D] text-[11px]">★</span>
                    </span>

                    <div className="flex-1 h-2 sm:h-2.5 bg-[#F0EEE7] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#FF8A3D] rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <span className="w-10 text-right text-[#83887B] font-medium">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 pt-4 border-t border-[#E9E6DD]">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#16181C]">Top reviews</span>

              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as 'recent' | 'top' | 'lowest')}
                  className="appearance-none bg-white border border-[#E9E6DD] rounded-xl px-3.5 py-1.5 pr-8 text-xs sm:text-sm font-medium text-[#16181C] hover:border-neutral-400 focus:outline-none focus:border-[#3355FF] transition-colors cursor-pointer"
                >
                  <option value="recent">Most recent</option>
                  <option value="top">Highest rating</option>
                  <option value="lowest">Lowest rating</option>
                </select>
                <svg
                  className="w-4 h-4 text-[#83887B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {isLoadingRatings ? (
              <div className="py-12 flex justify-center">
                <Spinner size="md" />
              </div>
            ) : ratings.length === 0 ? (
              <div className="py-8 text-center text-xs sm:text-sm text-[#83887B]">
                No reviews found for this filter.
              </div>
            ) : (
              <div className="divide-y divide-[#E9E6DD] space-y-6">
                {ratings.map((review) => (
                  <div key={review.id} className="pt-6 first:pt-0 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#EBF0FF] text-[#3355FF] font-semibold text-xs flex items-center justify-center flex-shrink-0">
                        {review.reviewerName[0]?.toUpperCase() || 'U'}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[#16181C]">
                          {review.reviewerName}
                        </span>

                        {review.isVerifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
                            <svg className="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                              <path
                                fillRule="evenodd"
                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                clipRule="evenodd"
                              />
                            </svg>
                            <span>Verified purchase</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <svg
                          key={star}
                          className="w-3.5 h-3.5 flex-shrink-0"
                          viewBox="0 0 20 20"
                          fill={star <= Math.round(review.rate) ? '#FF8A3D' : 'none'}
                          stroke={star <= Math.round(review.rate) ? '#FF8A3D' : '#D3D1C7'}
                          strokeWidth="1.5"
                        >
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      ))}
                    </div>

                    {review.title && (
                      <h4 className="font-bold text-sm text-[#16181C] leading-snug">
                        {review.title}
                      </h4>
                    )}

                    <div className="text-xs text-[#83887B]">
                      Reviewed on {formatReviewDate(review.createdAt)}
                    </div>

                    {review.comment && (
                      <p className="text-sm text-[#4A4E57] leading-relaxed pt-1">
                        {review.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {ratings.length > 0 && ratings.length < totalCount && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="px-6 py-2.5 border border-[#E9E6DD] rounded-xl text-xs sm:text-sm font-semibold text-[#16181C] hover:bg-[#F9F8F6] transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoadingMore && <Spinner size="sm" />}
                  <span>Show more reviews</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ProductRatings;
