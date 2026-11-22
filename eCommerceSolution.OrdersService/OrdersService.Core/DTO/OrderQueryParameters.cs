namespace OrdersService.Core.DTO
{
    public class OrderQueryParameters
    {
        public string? Status { get; set; }
        public string? TimeFilter { get; set; } = "lastmonth";
    }
}
