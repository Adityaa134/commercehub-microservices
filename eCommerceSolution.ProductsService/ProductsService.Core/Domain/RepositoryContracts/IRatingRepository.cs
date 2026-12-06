using ProductsService.Core.Domain.Entities;
using ProductsService.Core.DTO;

namespace ProductsService.Core.Domain.RepositoryContracts
{
    public interface IRatingRepository
    {
        Task<Rating> AddRatingAsync(Rating rating);
        Task<bool> HasUserRatedProductInOrderAsync(Guid orderId, Guid productId);
        Task<(List<Rating> Ratings, int TotalCount)> GetRatingsByProductIdAsync(Guid productId, RatingQueryParameters parameters);
        Task<RatingSummaryResponse> GetRatingSummaryByProductIdAsync(Guid productId);
        Task UpdateProductRatingStatsAsync(Guid productId);
    }
}
