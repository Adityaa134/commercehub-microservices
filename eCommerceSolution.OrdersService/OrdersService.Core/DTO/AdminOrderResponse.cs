namespace OrdersService.Core.DTO
{
    public class AdminOrderResponse
    {
        public Guid OrderId { get; set; }
        public DateTime OrderDate { get; set; }
        public string ShippingFullName { get; set; } = string.Empty;
        public string ShippingCity { get; set; } = string.Empty;
        public int TotalItems { get; set; }
        public decimal TotalPrice { get; set; }
        public string OrderStatus { get; set; } = string.Empty;
    }
}
