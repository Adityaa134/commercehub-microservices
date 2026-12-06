using AutoMapper;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.Domain.RepositoryContracts;
using ProductsService.Core.DTO;
using ProductsService.Core.Exceptions;
using ProductsService.Core.ServiceContracts;

namespace ProductsService.Core.Services
{
    public class RatingService : IRatingService
    {
        private readonly IRatingRepository _ratingRepository;
        private readonly IProductRepository _productRepository;
        private readonly IMapper _mapper;

        public RatingService(
            IRatingRepository ratingRepository,
            IProductRepository productRepository,
            IMapper mapper)
        {
            _ratingRepository = ratingRepository;
            _productRepository = productRepository;
            _mapper = mapper;
        }

        public async Task<RatingResponse> AddRatingAsync(Guid userId, string reviewerName, RatingAddRequest request)
        {
            if (request == null)
                throw new BusinessValidationException("Rating request cannot be null.");

            if (request.Rate < 1 || request.Rate > 5)
                throw new BusinessValidationException("Rating must be between 1 and 5.");

            if (request.ProductId == Guid.Empty)
                throw new BusinessValidationException("Product ID cannot be empty.");

            if (request.OrderId == Guid.Empty)
                throw new BusinessValidationException("Order ID cannot be empty.");

            bool isProductExist = await _productRepository.IsProductExistAsync(request.ProductId);
            if (!isProductExist)
                throw new NotFoundException("Product not found.");

            bool hasAlreadyRated = await _ratingRepository.HasUserRatedProductInOrderAsync(request.OrderId, request.ProductId);
            if (hasAlreadyRated)
                throw new ConflictException("You have already reviewed this product for this order.");

            Rating rating = _mapper.Map<Rating>(request);
            rating.Id = Guid.NewGuid();
            rating.UserId = userId;
            rating.ReviewerName = string.IsNullOrWhiteSpace(reviewerName) ? "Verified Buyer" : reviewerName.Trim();
            rating.CreatedAt = DateTime.UtcNow;

            Rating savedRating = await _ratingRepository.AddRatingAsync(rating);
            return _mapper.Map<RatingResponse>(savedRating);
        }

        public async Task<PagedResult<RatingResponse>> GetRatingsByProductIdAsync(Guid productId, RatingQueryParameters parameters)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product ID cannot be empty.");

            if (parameters.Page < 1) parameters.Page = 1;
            parameters.Limit = 6;

            var (ratings, totalCount) = await _ratingRepository.GetRatingsByProductIdAsync(productId, parameters);

            return new PagedResult<RatingResponse>
            {
                Items = _mapper.Map<List<RatingResponse>>(ratings),
                TotalCount = totalCount,
                Page = parameters.Page,
                Limit = parameters.Limit
            };
        }

        public async Task<RatingSummaryResponse> GetRatingSummaryByProductIdAsync(Guid productId)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product ID cannot be empty.");

            return await _ratingRepository.GetRatingSummaryByProductIdAsync(productId);
        }
    }
}
