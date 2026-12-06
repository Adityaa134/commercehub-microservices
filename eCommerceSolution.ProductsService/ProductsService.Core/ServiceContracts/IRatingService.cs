using ProductsService.Core.DTO;

namespace ProductsService.Core.ServiceContracts
{
    public interface IRatingService
    {
        Task<RatingResponse> AddRatingAsync(Guid userId, string reviewerName, RatingAddRequest request);
        Task<PagedResult<RatingResponse>> GetRatingsByProductIdAsync(Guid productId, RatingQueryParameters parameters);
        Task<RatingSummaryResponse> GetRatingSummaryByProductIdAsync(Guid productId);
    }
}
