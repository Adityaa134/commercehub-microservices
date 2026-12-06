namespace ProductsService.Core.DTO
{
    public class RatingResponse
    {
        public Guid Id { get; set; }
        public Guid ProductId { get; set; }
        public string ReviewerName { get; set; } = string.Empty;
        public decimal Rate { get; set; }
        public string? Title { get; set; }
        public string? Comment { get; set; }
        public DateTime CreatedAt { get; set; }
        public bool IsVerifiedPurchase { get; set; } = true;
    }
}
