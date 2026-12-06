namespace ProductsService.Core.DTO
{
    public class RatingQueryParameters
    {
        public int Page { get; set; } = 1;
        public int Limit { get; set; } = 6;
        public string? SortBy { get; set; }
    }
}
