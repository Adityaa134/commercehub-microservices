namespace ProductsService.Core.DTO
{
    public class AdminProductQueryParameters
    {
        public string? Search { get; set; }
        public string? Status { get; set; }
        public int Page { get; set; } = 1;
        public int Limit { get; set; } = 12;
    }
}
