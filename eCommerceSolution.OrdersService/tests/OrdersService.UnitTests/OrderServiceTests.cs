using AutoFixture;
using AutoMapper;
using FluentAssertions;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using OrdersService.Core.Domain.Entities;
using OrdersService.Core.Domain.RepositoryContracts;
using OrdersService.Core.DTO;
using OrdersService.Core.Enums;
using OrdersService.Core.Exceptions;
using OrdersService.Core.Mappers;
using OrdersService.Core.ServiceContracts;
using OrdersService.Core.Services;

namespace OrdersService.UnitTests
{
    public class OrderServiceTests
    {
        private readonly IFixture _fixture;
        private readonly IMapper _mapper;
        private readonly Mock<IOrderRepository> _orderRepositoryMock;
        private readonly Mock<IUserServiceClient> _userServiceClientMock;
        private readonly Mock<IProductServiceClient> _productServiceClientMock;
        private readonly IOrderService _orderService;

        public OrderServiceTests()
        {
            _fixture = new Fixture();
            _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
                .ForEach(b => _fixture.Behaviors.Remove(b));
            _fixture.Behaviors.Add(new OmitOnRecursionBehavior());

            ServiceCollection services = new ServiceCollection();
            services.AddLogging();
            services.AddAutoMapper(cfg => { }, typeof(OrderMappingProfile).Assembly);
            ServiceProvider serviceProvider = services.BuildServiceProvider();
            _mapper = serviceProvider.GetRequiredService<IMapper>();

            _orderRepositoryMock = new Mock<IOrderRepository>();
            _userServiceClientMock = new Mock<IUserServiceClient>();
            _productServiceClientMock = new Mock<IProductServiceClient>();
            _orderService = new OrderService(
                _mapper,
                _orderRepositoryMock.Object,
                _userServiceClientMock.Object,
                _productServiceClientMock.Object);
        }

        #region CreateOrderAsync

        [Fact]
        public async Task CreateOrderAsync_WhenAddressNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            OrderAddRequest request = _fixture.Create<OrderAddRequest>();

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync((AddressResponse?)null);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()))
                .ReturnsAsync(new List<ProductResponse>());

            Func<Task> action = async () =>
            {
                await _orderService.CreateOrderAsync(userId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Address was not found.");

            _userServiceClientMock.Verify(client => client.GetAddressByIdAsync(request.AddressId), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CreateOrderAsync_WhenAddressBelongsToDifferentUser_ThrowsUnauthorizedOperationException()
        {
            Guid userId = Guid.NewGuid();
            OrderAddRequest request = _fixture.Create<OrderAddRequest>();
            AddressResponse address = _fixture.Build<AddressResponse>()
                .With(a => a.AddressId, request.AddressId)
                .With(a => a.UserId, Guid.NewGuid())
                .Create();

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync(address);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()))
                .ReturnsAsync(new List<ProductResponse>());

            Func<Task> action = async () =>
            {
                await _orderService.CreateOrderAsync(userId, request);
            };

            await action.Should().ThrowAsync<UnauthorizedOperationException>()
                .WithMessage("The address is invalid.");

            _userServiceClientMock.Verify(client => client.GetAddressByIdAsync(request.AddressId), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CreateOrderAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            OrderAddRequest request = _fixture.Create<OrderAddRequest>();
            AddressResponse address = _fixture.Build<AddressResponse>()
                .With(a => a.AddressId, request.AddressId)
                .With(a => a.UserId, userId)
                .Create();

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync(address);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()))
                .ReturnsAsync(new List<ProductResponse>());

            Func<Task> action = async () =>
            {
                await _orderService.CreateOrderAsync(userId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product was not found.");

            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CreateOrderAsync_WhenProductInactive_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            ProductResponse inactiveProduct = _fixture.Build<ProductResponse>()
                .With(p => p.IsActive, false)
                .With(p => p.QuantityInStock, 10)
                .Create();

            OrderAddRequest request = new OrderAddRequest
            {
                AddressId = Guid.NewGuid(),
                OrderItems = new List<OrderItemAddRequest>
                {
                    new OrderItemAddRequest
                    {
                        ProductId = inactiveProduct.ProductId,
                        Quantity = 1
                    }
                }
            };

            AddressResponse address = _fixture.Build<AddressResponse>()
                .With(a => a.AddressId, request.AddressId)
                .With(a => a.UserId, userId)
                .Create();

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync(address);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()))
                .ReturnsAsync(new List<ProductResponse> { inactiveProduct });

            Func<Task> action = async () =>
            {
                await _orderService.CreateOrderAsync(userId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage($"'{inactiveProduct.ProductName}' is currently unavailable.");

            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CreateOrderAsync_WhenInsufficientStock_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            ProductResponse lowStockProduct = _fixture.Build<ProductResponse>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 2)
                .Create();

            OrderAddRequest request = new OrderAddRequest
            {
                AddressId = Guid.NewGuid(),
                OrderItems = new List<OrderItemAddRequest>
                {
                    new OrderItemAddRequest
                    {
                        ProductId = lowStockProduct.ProductId,
                        Quantity = 5
                    }
                }
            };

            AddressResponse address = _fixture.Build<AddressResponse>()
                .With(a => a.AddressId, request.AddressId)
                .With(a => a.UserId, userId)
                .Create();

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync(address);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()))
                .ReturnsAsync(new List<ProductResponse> { lowStockProduct });

            Func<Task> action = async () =>
            {
                await _orderService.CreateOrderAsync(userId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage($"Not enough stock available for '{lowStockProduct.ProductName}'. Please reduce the quantity.");

            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CreateOrderAsync_WithValidRequest_CreatesOrderAndReturnsResponse()
        {
            Guid userId = Guid.NewGuid();
            ProductResponse firstProduct = _fixture.Build<ProductResponse>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 10)
                .With(p => p.UnitPrice, 500m)
                .Create();

            ProductResponse secondProduct = _fixture.Build<ProductResponse>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 5)
                .With(p => p.UnitPrice, 300m)
                .Create();

            OrderAddRequest request = new OrderAddRequest
            {
                AddressId = Guid.NewGuid(),
                OrderItems = new List<OrderItemAddRequest>
                {
                    new OrderItemAddRequest
                    {
                        ProductId = firstProduct.ProductId,
                        Quantity = 2
                    },
                    new OrderItemAddRequest
                    {
                        ProductId = secondProduct.ProductId,
                        Quantity = 1
                    }
                }
            };

            AddressResponse address = _fixture.Build<AddressResponse>()
                .With(a => a.AddressId, request.AddressId)
                .With(a => a.UserId, userId)
                .Create();

            Order expectedOrder = new Order
            {
                UserId = userId,
                AddressId = address.AddressId,
                ShippingFullName = address.FullName,
                ShippingPhoneNumber = address.PhoneNumber,
                ShippingAddressLine1 = address.AddressLine1,
                ShippingAddressLine2 = address.AddressLine2,
                ShippingCity = address.City,
                ShippingState = address.State,
                ShippingPinCode = address.PinCode,
                Landmark = address.Landmark,
                TotalPrice = (2 * firstProduct.UnitPrice) + (1 * secondProduct.UnitPrice),
                OrderItems = new List<OrderItem>
                {
                    new OrderItem
                    {
                        ProductId = firstProduct.ProductId,
                        ProductName = firstProduct.ProductName,
                        ProductImageUrl = firstProduct.ProductImageUrl,
                        Quantity = 2,
                        UnitPrice = firstProduct.UnitPrice
                    },
                    new OrderItem
                    {
                        ProductId = secondProduct.ProductId,
                        ProductName = secondProduct.ProductName,
                        ProductImageUrl = secondProduct.ProductImageUrl,
                        Quantity = 1,
                        UnitPrice = secondProduct.UnitPrice
                    }
                }
            };

            OrderResponse expectedResponse = CreateExpectedOrderResponse(expectedOrder);

            _userServiceClientMock
                .Setup(client => client.GetAddressByIdAsync(request.AddressId))
                .ReturnsAsync(address);

            _productServiceClientMock
                .Setup(client => client.GetProductsByIdsAsync(It.Is<List<Guid>>(ids =>
                    ids.Count == 2 &&
                    ids.Contains(firstProduct.ProductId) &&
                    ids.Contains(secondProduct.ProductId))))
                .ReturnsAsync(new List<ProductResponse> { firstProduct, secondProduct });

            _orderRepositoryMock
                .Setup(repo => repo.CreateOrderAsync(It.IsAny<Order>()))
                .ReturnsAsync((Order o) => o);

            OrderResponse actualResponse = await _orderService.CreateOrderAsync(userId, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse, options => options.Excluding(r => r.OrderDate));
            actualResponse.OrderDate.Should().BeCloseTo(DateTime.UtcNow, TimeSpan.FromSeconds(5));

            _userServiceClientMock.Verify(client => client.GetAddressByIdAsync(request.AddressId), Times.Once);
            _productServiceClientMock.Verify(client => client.GetProductsByIdsAsync(It.IsAny<List<Guid>>()), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.CreateOrderAsync(It.Is<Order>(o =>
                o.UserId == userId &&
                o.AddressId == request.AddressId &&
                o.TotalPrice == expectedOrder.TotalPrice &&
                o.OrderItems.Count == 2)), Times.Once);
        }

        #endregion

        #region GetOrderByIdAsync

        [Fact]
        public async Task GetOrderByIdAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Guid orderId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _orderService.GetOrderByIdAsync(userId, orderId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Order ID cannot be empty.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetOrderByIdAsync_WhenOrderNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            Guid orderId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderByIdAsync(orderId))
                .ReturnsAsync((OrderResponse?)null);

            Func<Task> action = async () =>
            {
                await _orderService.GetOrderByIdAsync(userId, orderId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Order was not found.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(orderId), Times.Once);
        }

        [Fact]
        public async Task GetOrderByIdAsync_WhenOrderBelongsToDifferentUser_ThrowsNotFoundException()
        {
            Guid requestUserId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, Guid.NewGuid())
                .Create();

            OrderResponse repoOrder = CreateExpectedOrderResponse(order);

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderByIdAsync(order.Id))
                .ReturnsAsync(repoOrder);

            Func<Task> action = async () =>
            {
                await _orderService.GetOrderByIdAsync(requestUserId, order.Id);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Order was not found.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(order.Id), Times.Once);
        }

        [Fact]
        public async Task GetOrderByIdAsync_WithValidIdAndOwner_ReturnsOrderResponse()
        {
            Guid userId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .Create();

            OrderResponse repoOrder = CreateExpectedOrderResponse(order);
            OrderResponse expectedResponse = CreateExpectedOrderResponse(order);

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderByIdAsync(order.Id))
                .ReturnsAsync(repoOrder);

            OrderResponse actualResponse = await _orderService.GetOrderByIdAsync(userId, order.Id);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(order.Id), Times.Once);
        }

        #endregion

        #region GetOrderByIdAdminAsync

        [Fact]
        public async Task GetOrderByIdAdminAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid orderId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _orderService.GetOrderByIdAdminAsync(orderId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Order ID cannot be empty.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetOrderByIdAdminAsync_WhenOrderNotFound_ThrowsNotFoundException()
        {
            Guid orderId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderByIdAsync(orderId))
                .ReturnsAsync((OrderResponse?)null);

            Func<Task> action = async () =>
            {
                await _orderService.GetOrderByIdAdminAsync(orderId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Order was not found.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(orderId), Times.Once);
        }

        [Fact]
        public async Task GetOrderByIdAdminAsync_WithValidId_ReturnsOrderResponse()
        {
            Order order = _fixture.Create<Order>();
            OrderResponse repoOrder = CreateExpectedOrderResponse(order);
            OrderResponse expectedResponse = CreateExpectedOrderResponse(order);

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderByIdAsync(order.Id))
                .ReturnsAsync(repoOrder);

            OrderResponse actualResponse = await _orderService.GetOrderByIdAdminAsync(order.Id);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _orderRepositoryMock.Verify(repo => repo.GetOrderByIdAsync(order.Id), Times.Once);
        }

        #endregion

        #region GetOrdersByUserIdAsync

        [Fact]
        public async Task GetOrdersByUserIdAsync_WhenOrdersExist_ReturnsOrdersList()
        {
            Guid userId = Guid.NewGuid();
            OrderQueryParameters parameters = new OrderQueryParameters
            {
                Status = "pending",
                TimeFilter = "6months"
            };

            Order firstOrder = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .Create();

            Order secondOrder = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .Create();

            List<OrderResponse> repoOrders = new List<OrderResponse>
            {
                CreateExpectedOrderResponse(firstOrder),
                CreateExpectedOrderResponse(secondOrder)
            };

            List<OrderResponse> expectedOrders = new List<OrderResponse>
            {
                CreateExpectedOrderResponse(firstOrder),
                CreateExpectedOrderResponse(secondOrder)
            };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrdersByUserIdAsync(userId, parameters))
                .ReturnsAsync(repoOrders);

            List<OrderResponse> actualOrders = await _orderService.GetOrdersByUserIdAsync(userId, parameters);

            actualOrders.Should().NotBeNull();
            actualOrders.Should().BeEquivalentTo(expectedOrders);

            _orderRepositoryMock.Verify(repo => repo.GetOrdersByUserIdAsync(userId, parameters), Times.Once);
        }

        [Fact]
        public async Task GetOrdersByUserIdAsync_WhenNoOrdersFound_ReturnsEmptyList()
        {
            Guid userId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrdersByUserIdAsync(userId, null))
                .ReturnsAsync((List<OrderResponse>?)null);

            List<OrderResponse> actualOrders = await _orderService.GetOrdersByUserIdAsync(userId);

            actualOrders.Should().NotBeNull().And.BeEmpty();

            _orderRepositoryMock.Verify(repo => repo.GetOrdersByUserIdAsync(userId, null), Times.Once);
        }

        #endregion

        #region GetOrdersAdminAsync

        [Fact]
        public async Task GetOrdersAdminAsync_WithInvalidStatus_ThrowsBusinessValidationException()
        {
            AdminOrderQueryParameters parameters = new AdminOrderQueryParameters
            {
                Status = "unknown"
            };

            Func<Task> action = async () =>
            {
                await _orderService.GetOrdersAdminAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Invalid status filter.");

            _orderRepositoryMock.Verify(repo => repo.GetOrdersAdminAsync(It.IsAny<AdminOrderQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetOrdersAdminAsync_WithValidParameters_ReturnsOrders()
        {
            AdminOrderQueryParameters parameters = new AdminOrderQueryParameters
            {
                Page = 1,
                Limit = 12,
                Search = "Aditya",
                Status = "  Confirmed  "
            };

            AdminOrderResponse firstOrder = _fixture.Build<AdminOrderResponse>()
                .With(o => o.OrderStatus, "Confirmed")
                .Create();

            AdminOrderResponse secondOrder = _fixture.Build<AdminOrderResponse>()
                .With(o => o.OrderStatus, "Confirmed")
                .Create();

            List<AdminOrderResponse> orders = new List<AdminOrderResponse> { firstOrder, secondOrder };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrdersAdminAsync(parameters))
                .ReturnsAsync((orders, 2));

            PagedResult<AdminOrderResponse> result = await _orderService.GetOrdersAdminAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEquivalentTo(orders);
            result.TotalCount.Should().Be(2);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            result.TotalPages.Should().Be(1);
            parameters.Status.Should().Be("confirmed");

            _orderRepositoryMock.Verify(repo => repo.GetOrdersAdminAsync(parameters), Times.Once);
        }

        [Fact]
        public async Task GetOrdersAdminAsync_WithDefaultStatus_ReturnsAllOrders()
        {
            AdminOrderQueryParameters parameters = new AdminOrderQueryParameters();

            AdminOrderResponse pendingOrder = _fixture.Build<AdminOrderResponse>()
                .With(o => o.OrderStatus, "Pending")
                .Create();

            AdminOrderResponse deliveredOrder = _fixture.Build<AdminOrderResponse>()
                .With(o => o.OrderStatus, "Delivered")
                .Create();

            List<AdminOrderResponse> orders = new List<AdminOrderResponse> { pendingOrder, deliveredOrder };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrdersAdminAsync(parameters))
                .ReturnsAsync((orders, 2));

            PagedResult<AdminOrderResponse> result = await _orderService.GetOrdersAdminAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEquivalentTo(orders);
            result.TotalCount.Should().Be(2);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            parameters.Status.Should().BeNull();

            _orderRepositoryMock.Verify(repo => repo.GetOrdersAdminAsync(parameters), Times.Once);
        }

        #endregion

        #region IsOrderExistAsync

        [Fact]
        public async Task IsOrderExistAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid orderId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _orderService.IsOrderExistAsync(orderId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Order ID cannot be empty.");

            _orderRepositoryMock.Verify(repo => repo.IsOrderExistAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task IsOrderExistAsync_WhenOrderExists_ReturnsTrue()
        {
            Guid orderId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.IsOrderExistAsync(orderId))
                .ReturnsAsync(true);

            bool result = await _orderService.IsOrderExistAsync(orderId);

            result.Should().BeTrue();
            _orderRepositoryMock.Verify(repo => repo.IsOrderExistAsync(orderId), Times.Once);
        }

        [Fact]
        public async Task IsOrderExistAsync_WhenOrderDoesNotExist_ReturnsFalse()
        {
            Guid orderId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.IsOrderExistAsync(orderId))
                .ReturnsAsync(false);

            bool result = await _orderService.IsOrderExistAsync(orderId);

            result.Should().BeFalse();
            _orderRepositoryMock.Verify(repo => repo.IsOrderExistAsync(orderId), Times.Once);
        }

        #endregion

        #region CancelOrderAsync

        [Fact]
        public async Task CancelOrderAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Guid orderId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _orderService.CancelOrderAsync(userId, orderId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Order ID cannot be empty.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task CancelOrderAsync_WhenOrderNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            Guid orderId = Guid.NewGuid();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(orderId))
                .ReturnsAsync((Order?)null);

            Func<Task> action = async () =>
            {
                await _orderService.CancelOrderAsync(userId, orderId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Order was not found.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(orderId), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CancelOrderAsync_WhenOrderBelongsToDifferentUser_ThrowsUnauthorizedOperationException()
        {
            Guid requestUserId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, Guid.NewGuid())
                .Create();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.CancelOrderAsync(requestUserId, order.Id);
            };

            await action.Should().ThrowAsync<UnauthorizedOperationException>()
                .WithMessage("You do not have permission to cancel this order.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(order.Id), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CancelOrderAsync_WhenOrderAlreadyCancelled_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .With(o => o.OrderStatus, OrderStatus.Cancelled)
                .Create();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.CancelOrderAsync(userId, order.Id);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("This order is already cancelled.");

            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CancelOrderAsync_WhenOrderShippedOrDelivered_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .With(o => o.OrderStatus, OrderStatus.Shipped)
                .Create();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.CancelOrderAsync(userId, order.Id);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("This order cannot be cancelled as it has already been shipped or delivered.");

            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task CancelOrderAsync_WithValidOrder_CancelsOrderAndReturnsResponse()
        {
            Guid userId = Guid.NewGuid();
            Order order = _fixture.Build<Order>()
                .With(o => o.UserId, userId)
                .With(o => o.OrderStatus, OrderStatus.Pending)
                .Create();

            OrderResponse expectedResponse = CreateExpectedOrderResponse(order);
            expectedResponse.OrderStatus = OrderStatus.Cancelled.ToString();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            _orderRepositoryMock
                .Setup(repo => repo.UpdateOrderAsync(It.IsAny<Order>()))
                .ReturnsAsync((Order o) => o);

            OrderResponse actualResponse = await _orderService.CancelOrderAsync(userId, order.Id);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(order.Id), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.Is<Order>(o =>
                o.Id == order.Id &&
                o.OrderStatus == OrderStatus.Cancelled)), Times.Once);
        }
        
        #endregion

        #region UpdateOrderStatusAsync

        [Fact]
        public async Task UpdateOrderStatusAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid orderId = Guid.Empty;
            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Confirmed
            };

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(orderId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Order ID cannot be empty.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenStatusInvalid_ThrowsBusinessValidationException()
        {
            Guid orderId = Guid.NewGuid();
            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = null
            };

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(orderId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Invalid order status.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenTargetStatusIsCancelled_ThrowsBusinessValidationException()
        {
            Guid orderId = Guid.NewGuid();
            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Cancelled
            };

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(orderId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Admins cannot cancel orders.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenOrderNotFound_ThrowsNotFoundException()
        {
            Guid orderId = Guid.NewGuid();
            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Confirmed
            };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(orderId))
                .ReturnsAsync((Order?)null);

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(orderId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Order was not found.");

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(orderId), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenOrderAlreadyCancelled_ThrowsBusinessValidationException()
        {
            Order order = _fixture.Build<Order>()
                .With(o => o.OrderStatus, OrderStatus.Cancelled)
                .Create();

            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Confirmed
            };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(order.Id, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Cannot update status of a cancelled order.");

            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenOrderAlreadyDelivered_ThrowsBusinessValidationException()
        {
            Order order = _fixture.Build<Order>()
                .With(o => o.OrderStatus, OrderStatus.Delivered)
                .Create();

            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Shipped
            };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(order.Id, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Delivered order status cannot be changed.");

            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WhenTransitionInvalid_ThrowsBusinessValidationException()
        {
            Order order = _fixture.Build<Order>()
                .With(o => o.OrderStatus, OrderStatus.Pending)
                .Create();

            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Delivered
            };

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            Func<Task> action = async () =>
            {
                await _orderService.UpdateOrderStatusAsync(order.Id, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage($"Cannot change order status from {order.OrderStatus} to {request.OrderStatus}.");

            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.IsAny<Order>()), Times.Never);
        }

        [Fact]
        public async Task UpdateOrderStatusAsync_WithValidNextStatus_UpdatesStatusAndReturnsResponse()
        {
            Order order = _fixture.Build<Order>()
                .With(o => o.OrderStatus, OrderStatus.Pending)
                .Create();

            OrderStatusUpdateRequest request = new OrderStatusUpdateRequest
            {
                OrderStatus = OrderStatus.Confirmed
            };

            OrderResponse expectedResponse = CreateExpectedOrderResponse(order);
            expectedResponse.OrderStatus = OrderStatus.Confirmed.ToString();

            _orderRepositoryMock
                .Setup(repo => repo.GetOrderEntityByIdAsync(order.Id))
                .ReturnsAsync(order);

            _orderRepositoryMock
                .Setup(repo => repo.UpdateOrderAsync(It.IsAny<Order>()))
                .ReturnsAsync((Order o) => o);

            OrderResponse actualResponse = await _orderService.UpdateOrderStatusAsync(order.Id, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _orderRepositoryMock.Verify(repo => repo.GetOrderEntityByIdAsync(order.Id), Times.Once);
            _orderRepositoryMock.Verify(repo => repo.UpdateOrderAsync(It.Is<Order>(o =>
                o.Id == order.Id &&
                o.OrderStatus == OrderStatus.Confirmed)), Times.Once);
        }

        #endregion

        #region Helpers

        private static OrderResponse CreateExpectedOrderResponse(Order order)
        {
            return new OrderResponse
            {
                OrderId = order.Id,
                UserId = order.UserId,
                AddressId = order.AddressId,
                ShippingFullName = order.ShippingFullName,
                ShippingPhoneNumber = order.ShippingPhoneNumber,
                ShippingAddressLine1 = order.ShippingAddressLine1,
                ShippingAddressLine2 = order.ShippingAddressLine2,
                ShippingCity = order.ShippingCity,
                ShippingState = order.ShippingState,
                ShippingPinCode = order.ShippingPinCode,
                Landmark = order.Landmark,
                OrderStatus = order.OrderStatus.ToString(),
                OrderDate = order.OrderDate,
                TotalPrice = order.TotalPrice,
                OrderItems = order.OrderItems.Select(oi => new OrderItemResponse
                {
                    ProductId = oi.ProductId,
                    ProductName = oi.ProductName,
                    ProductImageUrl = oi.ProductImageUrl,
                    Quantity = oi.Quantity,
                    UnitPrice = oi.UnitPrice,
                    TotalPrice = oi.Quantity * oi.UnitPrice
                }).ToList()
            };
        }

        #endregion
    }
}
