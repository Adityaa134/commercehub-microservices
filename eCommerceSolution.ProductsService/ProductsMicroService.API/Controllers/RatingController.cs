using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductsService.Core.DTO;
using ProductsService.Core.ServiceContracts;

namespace ProductsMicroService.API.Controllers
{
    [Authorize]
    public class RatingController : BaseController
    {
        private readonly IRatingService _ratingService;

        public RatingController(IRatingService ratingService)
        {
            _ratingService = ratingService;
        }

        [HttpPost]
        public async Task<ActionResult<RatingResponse>> AddRating(RatingAddRequest request)
        {
            Guid userId = GetUserId();
            string reviewerName = User.FindFirstValue(ClaimTypes.Name) ?? "Verified Buyer";

            RatingResponse ratingResponse = await _ratingService.AddRatingAsync(userId, reviewerName, request);
            return Ok(ratingResponse);
        }

        [HttpGet("product/{productId:guid}")]
        [AllowAnonymous]
        public async Task<ActionResult<PagedResult<RatingResponse>>> GetRatingsByProductId(
            Guid productId,
            [FromQuery] RatingQueryParameters parameters)
        {
            PagedResult<RatingResponse> result = await _ratingService.GetRatingsByProductIdAsync(productId, parameters);
            return Ok(result);
        }

        [HttpGet("product/{productId:guid}/summary")]
        [AllowAnonymous]
        public async Task<ActionResult<RatingSummaryResponse>> GetRatingSummaryByProductId(Guid productId)
        {
            RatingSummaryResponse summary = await _ratingService.GetRatingSummaryByProductIdAsync(productId);
            return Ok(summary);
        }
    }
}
