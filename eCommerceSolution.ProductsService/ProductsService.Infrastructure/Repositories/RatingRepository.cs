using Microsoft.EntityFrameworkCore;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.Domain.RepositoryContracts;
using ProductsService.Core.DTO;
using ProductsService.Infrastructure.DBContext;

namespace ProductsService.Infrastructure.Repositories
{
    public class RatingRepository : IRatingRepository
    {
        private readonly ApplicationDbContext _dbContext;

        public RatingRepository(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<Rating> AddRatingAsync(Rating rating)
        {
            await _dbContext.Ratings.AddAsync(rating);
            await _dbContext.SaveChangesAsync();

            await UpdateProductRatingStatsAsync(rating.ProductId);

            return rating;
        }

        public async Task<bool> HasUserRatedProductInOrderAsync(Guid orderId, Guid productId)
        {
            return await _dbContext.Ratings
                .AnyAsync(r => r.OrderId == orderId && r.ProductId == productId);
        }

        public async Task<(List<Rating> Ratings, int TotalCount)> GetRatingsByProductIdAsync(Guid productId, RatingQueryParameters parameters)
        {
            IQueryable<Rating> query = _dbContext.Ratings
                .AsNoTracking()
                .Where(r => r.ProductId == productId);

            int totalCount = await query.CountAsync();

            query = (parameters.SortBy?.Trim().ToLowerInvariant()) switch
            {
                "top" or "highest" => query.OrderByDescending(r => r.Rate).ThenByDescending(r => r.CreatedAt),
                "lowest" => query.OrderBy(r => r.Rate).ThenByDescending(r => r.CreatedAt),
                "recent" or "newest" => query.OrderByDescending(r => r.CreatedAt),
                _ => query.OrderByDescending(r => r.CreatedAt)
            };

            List<Rating> ratings = await query
                .Skip((parameters.Page - 1) * parameters.Limit)
                .Take(parameters.Limit)
                .ToListAsync();

            return (ratings, totalCount);
        }

        public async Task<RatingSummaryResponse> GetRatingSummaryByProductIdAsync(Guid productId)
        {
            Product? product = await _dbContext.Products
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == productId);

            List<decimal> ratings = await _dbContext.Ratings
                .AsNoTracking()
                .Where(r => r.ProductId == productId)
                .Select(r => r.Rate)
                .ToListAsync();

            int totalRatings = ratings.Count;
            decimal averageRating = totalRatings > 0 
                ? Math.Round(ratings.Average(), 1) 
                : (product?.AverageRating ?? 0);

            Dictionary<int, int> starCounts = new Dictionary<int, int>
            {
                { 5, 0 },
                { 4, 0 },
                { 3, 0 },
                { 2, 0 },
                { 1, 0 }
            };

            Dictionary<int, int> starPercentages = new Dictionary<int, int>
            {
                { 5, 0 },
                { 4, 0 },
                { 3, 0 },
                { 2, 0 },
                { 1, 0 }
            };

            foreach (decimal rate in ratings)
            {
                int star = (int)Math.Clamp(Math.Round(rate), 1, 5);
                starCounts[star]++;
            }

            if (totalRatings > 0)
            {
                for (int star = 1; star <= 5; star++)
                {
                    starPercentages[star] = (int)Math.Round((double)starCounts[star] / totalRatings * 100);
                }
            }

            return new RatingSummaryResponse
            {
                AverageRating = averageRating,
                TotalRatings = totalRatings,
                StarCounts = starCounts,
                StarPercentages = starPercentages
            };
        }

        public async Task UpdateProductRatingStatsAsync(Guid productId)
        {
            Product? product = await _dbContext.Products.FirstOrDefaultAsync(p => p.Id == productId);
            if (product == null) return;

            var stats = await _dbContext.Ratings
                .Where(r => r.ProductId == productId)
                .GroupBy(r => r.ProductId)
                .Select(g => new
                {
                    Average = g.Average(r => r.Rate),
                    Count = g.Count()
                })
                .FirstOrDefaultAsync();

            product.AverageRating = stats != null ? Math.Round(stats.Average, 1) : 0;
            product.TotalRatings = stats?.Count ?? 0;

            await _dbContext.SaveChangesAsync();
        }
    }
}
