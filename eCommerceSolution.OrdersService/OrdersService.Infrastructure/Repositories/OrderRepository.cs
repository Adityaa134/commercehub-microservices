using Microsoft.EntityFrameworkCore;
using OrdersService.Core.Domain.Entities;
using OrdersService.Core.Domain.RepositoryContracts;
using OrdersService.Core.DTO;
using OrdersService.Core.Enums;
using OrdersService.Infrastructure.DBContext;

namespace OrdersService.Infrastructure.Repositories
{
    public class OrderRepository : IOrderRepository
    {
        private readonly ApplicationDbContext _dbContext;

        public OrderRepository(ApplicationDbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task<Order> CreateOrderAsync(Order order)
        {
            await _dbContext.Orders.AddAsync(order);
            await _dbContext.SaveChangesAsync();
            return order;
        }

        public async Task<OrderResponse?> GetOrderByIdAsync(Guid orderId)
        {
            return await _dbContext.Orders
                .AsNoTracking()
                .Where(o => o.Id == orderId)
                .Select(o => new OrderResponse
                {
                    OrderId = o.Id,
                    OrderDate = o.OrderDate,
                    UserId = o.UserId,
                    AddressId = o.AddressId,
                    ShippingFullName = o.ShippingFullName,
                    ShippingPhoneNumber = o.ShippingPhoneNumber,
                    ShippingAddressLine1 = o.ShippingAddressLine1,
                    ShippingAddressLine2 = o.ShippingAddressLine2,
                    ShippingCity = o.ShippingCity,
                    ShippingState = o.ShippingState,
                    ShippingPinCode = o.ShippingPinCode,
                    Landmark = o.Landmark,
                    TotalPrice = o.TotalPrice,
                    OrderStatus = o.OrderStatus.ToString(),
                    OrderItems = o.OrderItems.Select(oi => new OrderItemResponse
                    {
                        ProductId = oi.ProductId,
                        ProductName = oi.ProductName,
                        ProductImageUrl = oi.ProductImageUrl,
                        Quantity = oi.Quantity,
                        UnitPrice = oi.UnitPrice,
                        TotalPrice = oi.UnitPrice * oi.Quantity
                    }).ToList()
                })
                .FirstOrDefaultAsync();
        }

        public async Task<List<OrderResponse>?> GetOrdersByUserIdAsync(Guid userId, OrderQueryParameters? parameters = null)
        {
            IQueryable<Order> query = _dbContext.Orders
                .AsNoTracking()
                .Where(o => o.UserId == userId);

            if (parameters != null)
            {
                if (!string.IsNullOrWhiteSpace(parameters.TimeFilter) &&
                    !parameters.TimeFilter.Equals("all", StringComparison.OrdinalIgnoreCase))
                {
                    DateTime cutoff = parameters.TimeFilter.ToLowerInvariant() switch
                    {
                        "lastmonth" or "1month" or "30days" => DateTime.UtcNow.AddMonths(-1),
                        "6months" => DateTime.UtcNow.AddMonths(-6),
                        _ => DateTime.MinValue
                    };

                    if (cutoff != DateTime.MinValue)
                    {
                        query = query.Where(o => o.OrderDate >= cutoff);
                    }
                }

                if (!string.IsNullOrWhiteSpace(parameters.Status))
                {
                    var statuses = parameters.Status
                        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                        .Select(s => s.ToLowerInvariant())
                        .ToList();

                    var targetStatuses = new List<OrderStatus>();
                    if (statuses.Contains("pending"))
                        targetStatuses.Add(OrderStatus.Pending);
                    if (statuses.Contains("confirmed"))
                        targetStatuses.Add(OrderStatus.Confirmed);
                    if (statuses.Contains("shipped"))
                        targetStatuses.Add(OrderStatus.Shipped);
                    if (statuses.Contains("delivered"))
                        targetStatuses.Add(OrderStatus.Delivered);
                    if (statuses.Contains("cancelled"))
                        targetStatuses.Add(OrderStatus.Cancelled);

                    if (targetStatuses.Any())
                    {
                        var distinctStatuses = targetStatuses.Distinct().ToList();
                        query = query.Where(o => distinctStatuses.Contains(o.OrderStatus));
                    }
                }
            }

            return await query
                .OrderByDescending(o => o.OrderDate)
                .Select(o => new OrderResponse
                {
                    OrderId = o.Id,
                    OrderDate = o.OrderDate,
                    UserId = o.UserId,
                    AddressId = o.AddressId,
                    ShippingFullName = o.ShippingFullName,
                    ShippingPhoneNumber = o.ShippingPhoneNumber,
                    ShippingAddressLine1 = o.ShippingAddressLine1,
                    ShippingAddressLine2 = o.ShippingAddressLine2,
                    ShippingCity = o.ShippingCity,
                    ShippingState = o.ShippingState,
                    ShippingPinCode = o.ShippingPinCode,
                    Landmark = o.Landmark,
                    TotalPrice = o.TotalPrice,
                    OrderStatus = o.OrderStatus.ToString(),
                    OrderItems = o.OrderItems.Select(oi => new OrderItemResponse
                    {
                        ProductId = oi.ProductId,
                        ProductName = oi.ProductName,
                        ProductImageUrl = oi.ProductImageUrl,
                        Quantity = oi.Quantity,
                        UnitPrice = oi.UnitPrice,
                        TotalPrice = oi.UnitPrice * oi.Quantity
                    }).ToList()
                })
                .ToListAsync();
        }

        public async Task<(List<AdminOrderResponse> Orders, int TotalCount)> GetOrdersAdminAsync(AdminOrderQueryParameters parameters)
        {
            IQueryable<Order> query = _dbContext.Orders.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(parameters.Search))
            {
                string search = parameters.Search.Trim();
                string orderIdSearch = search.TrimStart('#').Replace("-", "");

                if (!string.IsNullOrEmpty(orderIdSearch))
                {
                    query = query.Where(o =>
                        EF.Functions.Like(o.ShippingFullName, $"%{search}%") ||
                        EF.Functions.Like(o.Id.ToString().Replace("-", ""), $"{orderIdSearch}%"));
                }
                else
                {
                    query = query.Where(o => EF.Functions.Like(o.ShippingFullName, $"%{search}%"));
                }
            }

            if (!string.IsNullOrWhiteSpace(parameters.Status))
            {
                OrderStatus? targetStatus = parameters.Status.Trim().ToLowerInvariant() switch
                {
                    "pending" => OrderStatus.Pending,
                    "confirmed" => OrderStatus.Confirmed,
                    "shipped" => OrderStatus.Shipped,
                    "delivered" => OrderStatus.Delivered,
                    "cancelled" => OrderStatus.Cancelled,
                    _ => null
                };

                if (targetStatus.HasValue)
                {
                    query = query.Where(o => o.OrderStatus == targetStatus.Value);
                }
            }

            int totalCount = await query.CountAsync();

            List<AdminOrderResponse> orders = await query
                .OrderByDescending(o => o.OrderDate)
                .Skip((parameters.Page - 1) * parameters.Limit)
                .Take(parameters.Limit)
                .Select(o => new AdminOrderResponse
                {
                    OrderId = o.Id,
                    OrderDate = o.OrderDate,
                    ShippingFullName = o.ShippingFullName,
                    ShippingCity = o.ShippingCity,
                    TotalItems = o.OrderItems.Sum(oi => oi.Quantity),
                    TotalPrice = o.TotalPrice,
                    OrderStatus = o.OrderStatus.ToString()
                })
                .ToListAsync();

            return (orders, totalCount);
        }

        public async Task<bool> IsOrderExistAsync(Guid orderId)
        {
            return await _dbContext.Orders.AnyAsync(o => o.Id == orderId);
        }

        public async Task<Order?> GetOrderEntityByIdAsync(Guid orderId)
        {
            return await _dbContext.Orders
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.Id == orderId);
        }

        public async Task<Order> UpdateOrderAsync(Order order)
        {
            _dbContext.Orders.Update(order);
            await _dbContext.SaveChangesAsync();
            return order;
        }
    }
}
