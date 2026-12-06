import axiosInstance from './axios';
import {
  RatingResponse,
  RatingSummaryResponse,
  RatingQueryParameters,
} from '../types/rating.types';
import { PagedResult } from '../types/product.types';

export class RatingService {
  async getRatingSummary(productId: string): Promise<RatingSummaryResponse> {
    const response = await axiosInstance.get<RatingSummaryResponse>(
      `/api/ratings/product/${productId}/summary`
    );
    return response.data;
  }

  async getRatings(
    productId: string,
    params?: RatingQueryParameters
  ): Promise<PagedResult<RatingResponse>> {
    const response = await axiosInstance.get<PagedResult<RatingResponse>>(
      `/api/ratings/product/${productId}`,
      { params }
    );
    return response.data;
  }
}

export const ratingService = new RatingService();
export default ratingService;
