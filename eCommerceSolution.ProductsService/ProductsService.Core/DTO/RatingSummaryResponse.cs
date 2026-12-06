namespace ProductsService.Core.DTO
{
    public class RatingSummaryResponse
    {
        public decimal AverageRating { get; set; }
        public int TotalRatings { get; set; }
        public Dictionary<int, int> StarCounts { get; set; } = new();
        public Dictionary<int, int> StarPercentages { get; set; } = new();
    }
}
