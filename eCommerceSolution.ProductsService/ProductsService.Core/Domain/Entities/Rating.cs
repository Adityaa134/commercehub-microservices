using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace ProductsService.Core.Domain.Entities
{
    public class Rating
    {
        [Key]
        public Guid Id { get; set; }
        public Guid OrderId { get; set; }
        public Guid UserId { get; set; }
        public Guid ProductId { get; set; }

        [Required, StringLength(100)]
        public string ReviewerName { get; set; } = string.Empty;

        [Precision(18,2)]
        public decimal Rate { get; set; }

        [StringLength(150)]
        public string? Title { get; set; }

        [StringLength(500)]
        public string? Comment { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(ProductId))]
        public Product Product { get; set; }
    }
}
