export interface RatingResponse {
  id: string;
  productId: string;
  reviewerName: string;
  rate: number;
  title?: string | null;
  comment?: string | null;
  createdAt: string;
  isVerifiedPurchase: boolean;
}

export interface RatingSummaryResponse {
  averageRating: number;
  totalRatings: number;
  starCounts: Record<number, number>;
  starPercentages: Record<number, number>;
}

export interface RatingQueryParameters {
  page?: number;
  limit?: number;
  sortBy?: 'recent' | 'top' | 'lowest' | string;
}
