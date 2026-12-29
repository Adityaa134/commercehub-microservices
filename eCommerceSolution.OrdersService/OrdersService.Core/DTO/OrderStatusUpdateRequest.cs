using System.ComponentModel.DataAnnotations;
using OrdersService.Core.Enums;

namespace OrdersService.Core.DTO
{
    public class OrderStatusUpdateRequest
    {
        // Nullable so missing status isn't defaulted to Pending (0); Program.cs JsonStringEnumConverter parses status names from JSON
        [Required(ErrorMessage = "Order status is required.")]
        public OrderStatus? OrderStatus { get; set; }
    }
}
