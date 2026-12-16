using AutoFixture;
using AutoMapper;
using FluentAssertions;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using ProductsService.Core.Constants;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.Domain.RepositoryContracts;
using ProductsService.Core.DTO;
using ProductsService.Core.Exceptions;
using ProductsService.Core.Mappers;
using ProductsService.Core.ServiceContracts;
using ProductsService.Core.Services;

namespace ProductsService.UnitTests
{
    public class CartServiceTests
    {
        private const string ProductImagesBaseUrl = "https://storage.example.com/product-images/";

        private readonly IFixture _fixture;
        private readonly IMapper _mapper;
        private readonly Mock<ICartRepository> _cartRepositoryMock;
        private readonly Mock<IProductRepository> _productRepositoryMock;
        private readonly Mock<IImageService> _imageServiceMock;
        private readonly ICartService _cartService;

        public CartServiceTests()
        {
            _fixture = new Fixture();
            _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
                .ForEach(b => _fixture.Behaviors.Remove(b));
            _fixture.Behaviors.Add(new OmitOnRecursionBehavior());

            ServiceCollection services = new ServiceCollection();
            services.AddLogging();
            services.AddAutoMapper(cfg => { }, typeof(CartMappingProfile).Assembly);
            ServiceProvider serviceProvider = services.BuildServiceProvider();
            _mapper = serviceProvider.GetRequiredService<IMapper>();

            _cartRepositoryMock = new Mock<ICartRepository>();
            _productRepositoryMock = new Mock<IProductRepository>();
            _imageServiceMock = new Mock<IImageService>();
            _cartService = new CartService(
                _mapper,
                _cartRepositoryMock.Object,
                _productRepositoryMock.Object,
                _imageServiceMock.Object);
        }

        #region GetCartByUserIdAsync

        [Fact]
        public async Task GetCartByUserIdAsync_WhenCartNotFound_ReturnsEmptyCartResponse()
        {
            Guid userId = Guid.NewGuid();

            _cartRepositoryMock
                .Setup(repo => repo.GetCartByUserIdAsync(userId))
                .ReturnsAsync((CartResponse?)null);

            CartResponse cartResponseActual = await _cartService.GetCartByUserIdAsync(userId);

            cartResponseActual.Should().NotBeNull();
            cartResponseActual.UserId.Should().Be(userId);
            cartResponseActual.CartItems.Should().BeEmpty();
            cartResponseActual.CartTotal.Should().Be(0);
            cartResponseActual.TotalItems.Should().Be(0);

            _cartRepositoryMock.Verify(repo => repo.GetCartByUserIdAsync(userId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetCartByUserIdAsync_WhenCartExists_ReturnsCartResponse()
        {
            Guid userId = Guid.NewGuid();

            CartItemResponse firstItem = _fixture.Create<CartItemResponse>();
            CartItemResponse secondItem = _fixture.Create<CartItemResponse>();

            string firstBlobName = firstItem.ProductImagePath!;
            string secondBlobName = secondItem.ProductImagePath!;
            string firstImageUrl = $"{ProductImagesBaseUrl}{firstBlobName}";
            string secondImageUrl = $"{ProductImagesBaseUrl}{secondBlobName}";

            CartResponse cartFromRepo = new CartResponse
            {
                CartId = Guid.NewGuid(),
                UserId = userId,
                CartItems = new List<CartItemResponse> { firstItem, secondItem },
                CartTotal = firstItem.TotalPrice + secondItem.TotalPrice,
                TotalItems = firstItem.Quantity + secondItem.Quantity
            };

            CartResponse cartResponseExpected = CreateExpectedCartResponse(
                cartFromRepo,
                new List<string> { firstImageUrl, secondImageUrl });

            _cartRepositoryMock
                .Setup(repo => repo.GetCartByUserIdAsync(userId))
                .ReturnsAsync(cartFromRepo);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, firstBlobName))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, secondBlobName))
                .Returns(secondImageUrl);

            CartResponse cartResponseActual = await _cartService.GetCartByUserIdAsync(userId);

            cartResponseActual.Should().NotBeNull();
            cartResponseActual.Should().BeEquivalentTo(cartResponseExpected);

            _cartRepositoryMock.Verify(repo => repo.GetCartByUserIdAsync(userId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, firstBlobName), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, secondBlobName), Times.Once);
        }

        #endregion

        #region AddItemToCartAsync

        [Fact]
        public async Task AddItemToCartAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = Guid.NewGuid(),
                Quantity = 1
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(request.ProductId))
                .ReturnsAsync((Product?)null);

            Func<Task> action = async () =>
            {
                await _cartService.AddItemToCartAsync(userId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found or unavailable.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(request.ProductId), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.GetOrCreateCartAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task AddItemToCartAsync_WhenProductInactive_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, false)
                .Create();

            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = product.Id,
                Quantity = 1
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            Func<Task> action = async () =>
            {
                await _cartService.AddItemToCartAsync(userId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found or unavailable.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(product.Id), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.GetOrCreateCartAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task AddItemToCartAsync_WhenNewItemQuantityExceedsStock_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 2)
                .Create();

            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = product.Id,
                Quantity = 3
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync((CartItem?)null);

            Func<Task> action = async () =>
            {
                await _cartService.AddItemToCartAsync(userId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Only 2 items available in stock.");

            _cartRepositoryMock.Verify(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()), Times.Never);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
        }

        [Fact]
        public async Task AddItemToCartAsync_WhenCombinedQuantityExceedsStock_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 4)
                .Create();

            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            CartItem existingItem = new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = cart.Id,
                ProductId = product.Id,
                Quantity = 3
            };

            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = product.Id,
                Quantity = 2
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync(existingItem);

            Func<Task> action = async () =>
            {
                await _cartService.AddItemToCartAsync(userId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Only 4 items available in stock.");

            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
            _cartRepositoryMock.Verify(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()), Times.Never);
        }

        [Fact]
        public async Task AddItemToCartAsync_WhenItemNotInCart_AddsNewCartItemAndReturnsResponse()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 10)
                .With(p => p.UnitPrice, 500m)
                .Create();

            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = product.Id,
                Quantity = 2
            };

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            CartItemResponse cartItemResponseExpected = CreateExpectedCartItemResponse(product, request.Quantity, expectedImageUrl);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync((CartItem?)null);

            _cartRepositoryMock
                .Setup(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()))
                .ReturnsAsync((CartItem item) => item);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            CartItemResponse cartItemResponseActual = await _cartService.AddItemToCartAsync(userId, request);

            cartItemResponseActual.Should().NotBeNull();
            cartItemResponseActual.Should().BeEquivalentTo(cartItemResponseExpected);

            _cartRepositoryMock.Verify(
                repo => repo.AddCartItemAsync(It.Is<CartItem>(ci =>
                    ci.CartId == cart.Id &&
                    ci.ProductId == product.Id &&
                    ci.Quantity == request.Quantity)),
                Times.Once);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        [Fact]
        public async Task AddItemToCartAsync_WhenItemAlreadyInCart_UpdatesQuantityAndReturnsResponse()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 10)
                .With(p => p.UnitPrice, 750m)
                .Create();

            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            CartItem existingItem = new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = cart.Id,
                ProductId = product.Id,
                Quantity = 2
            };

            CartItemAddRequest request = new CartItemAddRequest
            {
                ProductId = product.Id,
                Quantity = 3
            };

            int expectedQuantity = existingItem.Quantity + request.Quantity;
            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            CartItemResponse cartItemResponseExpected = CreateExpectedCartItemResponse(product, expectedQuantity, expectedImageUrl);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync(existingItem);

            _cartRepositoryMock
                .Setup(repo => repo.UpdateCartItemQuantityAsync(existingItem, expectedQuantity))
                .ReturnsAsync((CartItem item, int qty) =>
                {
                    item.Quantity = qty;
                    return item;
                });

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            CartItemResponse cartItemResponseActual = await _cartService.AddItemToCartAsync(userId, request);

            cartItemResponseActual.Should().NotBeNull();
            cartItemResponseActual.Should().BeEquivalentTo(cartItemResponseExpected);

            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(existingItem, expectedQuantity), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()), Times.Never);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        #endregion

        #region UpdateCartItemQuantityAsync

        [Fact]
        public async Task UpdateCartItemQuantityAsync_WhenCartItemNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            CartItemUpdateRequest request = new CartItemUpdateRequest
            {
                ProductId = Guid.NewGuid(),
                Quantity = 2
            };

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, request.ProductId))
                .ReturnsAsync((CartItem?)null);

            Func<Task> action = async () =>
            {
                await _cartService.UpdateCartItemQuantityAsync(userId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Item not found in cart.");

            _cartRepositoryMock.Verify(repo => repo.GetCartItemAsync(userId, request.ProductId), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCartItemQuantityAsync_WhenQuantityExceedsStock_ThrowsBusinessValidationException()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.QuantityInStock, 2)
                .Create();

            CartItem cartItem = new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = Guid.NewGuid(),
                ProductId = product.Id,
                Quantity = 1,
                Product = product
            };

            CartItemUpdateRequest request = new CartItemUpdateRequest
            {
                ProductId = product.Id,
                Quantity = 4
            };

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync(cartItem);

            Func<Task> action = async () =>
            {
                await _cartService.UpdateCartItemQuantityAsync(userId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Only 2 items available in stock.");

            _cartRepositoryMock.Verify(repo => repo.GetCartItemAsync(userId, product.Id), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCartItemQuantityAsync_WithValidRequest_UpdatesQuantityAndReturnsResponse()
        {
            Guid userId = Guid.NewGuid();
            Product product = _fixture.Build<Product>()
                .With(p => p.QuantityInStock, 10)
                .With(p => p.UnitPrice, 600m)
                .Create();

            CartItem cartItem = new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = Guid.NewGuid(),
                ProductId = product.Id,
                Quantity = 1,
                Product = product
            };

            CartItemUpdateRequest request = new CartItemUpdateRequest
            {
                ProductId = product.Id,
                Quantity = 4
            };

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            CartItemResponse cartItemResponseExpected = CreateExpectedCartItemResponse(product, request.Quantity, expectedImageUrl);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync(cartItem);

            _cartRepositoryMock
                .Setup(repo => repo.UpdateCartItemQuantityAsync(cartItem, request.Quantity))
                .ReturnsAsync((CartItem item, int qty) =>
                {
                    item.Quantity = qty;
                    return item;
                });

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            CartItemResponse cartItemResponseActual = await _cartService.UpdateCartItemQuantityAsync(userId, request);

            cartItemResponseActual.Should().NotBeNull();
            cartItemResponseActual.Should().BeEquivalentTo(cartItemResponseExpected);

            _cartRepositoryMock.Verify(repo => repo.GetCartItemAsync(userId, product.Id), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(cartItem, request.Quantity), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        #endregion

        #region RemoveItemFromCartAsync

        [Fact]
        public async Task RemoveItemFromCartAsync_WhenItemExists_ReturnsTrue()
        {
            Guid userId = Guid.NewGuid();
            Guid productId = Guid.NewGuid();

            _cartRepositoryMock
                .Setup(repo => repo.RemoveCartItemAsync(userId, productId))
                .ReturnsAsync(true);

            bool result = await _cartService.RemoveItemFromCartAsync(userId, productId);

            result.Should().BeTrue();

            _cartRepositoryMock.Verify(repo => repo.RemoveCartItemAsync(userId, productId), Times.Once);
        }

        [Fact]
        public async Task RemoveItemFromCartAsync_WhenItemNotFound_ThrowsNotFoundException()
        {
            Guid userId = Guid.NewGuid();
            Guid productId = Guid.NewGuid();

            _cartRepositoryMock
                .Setup(repo => repo.RemoveCartItemAsync(userId, productId))
                .ReturnsAsync(false);

            Func<Task> action = async () =>
            {
                await _cartService.RemoveItemFromCartAsync(userId, productId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Item not found in cart.");

            _cartRepositoryMock.Verify(repo => repo.RemoveCartItemAsync(userId, productId), Times.Once);
        }

        #endregion

        #region MergeCartAsync

        [Fact]
        public async Task MergeCartAsync_WhenCartItemsEmpty_ReturnsCurrentCartWithoutMerging()
        {
            Guid userId = Guid.NewGuid();
            List<CartItemAddRequest> cartItems = new List<CartItemAddRequest>();

            CartItemResponse item = _fixture.Create<CartItemResponse>();
            string blobName = item.ProductImagePath!;
            string expectedImageUrl = $"{ProductImagesBaseUrl}{blobName}";

            CartResponse cartFromRepo = new CartResponse
            {
                CartId = Guid.NewGuid(),
                UserId = userId,
                CartItems = new List<CartItemResponse> { item },
                CartTotal = item.TotalPrice,
                TotalItems = item.Quantity
            };

            CartResponse cartResponseExpected = CreateExpectedCartResponse(
                cartFromRepo,
                new List<string> { expectedImageUrl });

            _cartRepositoryMock
                .Setup(repo => repo.GetCartByUserIdAsync(userId))
                .ReturnsAsync(cartFromRepo);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, blobName))
                .Returns(expectedImageUrl);

            CartResponse cartResponseActual = await _cartService.MergeCartAsync(userId, cartItems);

            cartResponseActual.Should().NotBeNull();
            cartResponseActual.Should().BeEquivalentTo(cartResponseExpected);

            _cartRepositoryMock.Verify(repo => repo.GetCartByUserIdAsync(userId), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.GetOrCreateCartAsync(It.IsAny<Guid>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(It.IsAny<Guid>()), Times.Never);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, blobName), Times.Once);
        }

        [Fact]
        public async Task MergeCartAsync_WhenItemNotInCart_AddsNewItemWithAllowedQuantity()
        {
            Guid userId = Guid.NewGuid();
            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            Product firstProduct = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 3)
                .With(p => p.UnitPrice, 500m)
                .Create();

            Product secondProduct = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 2)
                .With(p => p.UnitPrice, 300m)
                .Create();

            List<CartItemAddRequest> cartItems = new List<CartItemAddRequest>
            {
                new CartItemAddRequest { ProductId = firstProduct.Id, Quantity = 3 },
                new CartItemAddRequest { ProductId = secondProduct.Id, Quantity = 4 }
            };

            string firstBlobName = firstProduct.ProductImagePath;
            string secondBlobName = secondProduct.ProductImagePath;
            string firstImageUrl = $"{ProductImagesBaseUrl}{firstBlobName}";
            string secondImageUrl = $"{ProductImagesBaseUrl}{secondBlobName}";

            CartResponse cartFromRepo = new CartResponse
            {
                CartId = cart.Id,
                UserId = userId,
                CartItems = new List<CartItemResponse>
                {
                    CreateExpectedCartItemResponse(firstProduct, 3, firstBlobName),
                    CreateExpectedCartItemResponse(secondProduct, 2, secondBlobName)
                },
                CartTotal = (3 * firstProduct.UnitPrice) + (2 * secondProduct.UnitPrice),
                TotalItems = 5
            };

            CartResponse cartResponseExpected = CreateExpectedCartResponse(
                cartFromRepo,
                new List<string> { firstImageUrl, secondImageUrl });

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(firstProduct.Id))
                .ReturnsAsync(firstProduct);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(secondProduct.Id))
                .ReturnsAsync(secondProduct);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, firstProduct.Id))
                .ReturnsAsync((CartItem?)null);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, secondProduct.Id))
                .ReturnsAsync((CartItem?)null);

            _cartRepositoryMock
                .Setup(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()))
                .ReturnsAsync((CartItem item) => item);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartByUserIdAsync(userId))
                .ReturnsAsync(cartFromRepo);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, firstBlobName))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, secondBlobName))
                .Returns(secondImageUrl);

            CartResponse cartResponseActual = await _cartService.MergeCartAsync(userId, cartItems);

            cartResponseActual.Should().NotBeNull();
            cartResponseActual.Should().BeEquivalentTo(cartResponseExpected);

            _cartRepositoryMock.Verify(
                repo => repo.AddCartItemAsync(It.Is<CartItem>(ci =>
                    ci.CartId == cart.Id &&
                    ci.ProductId == firstProduct.Id &&
                    ci.Quantity == 3)),
                Times.Once);
            _cartRepositoryMock.Verify(
                repo => repo.AddCartItemAsync(It.Is<CartItem>(ci =>
                    ci.CartId == cart.Id &&
                    ci.ProductId == secondProduct.Id &&
                    ci.Quantity == 2)),
                Times.Once);
            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(It.IsAny<CartItem>(), It.IsAny<int>()), Times.Never);
            _cartRepositoryMock.Verify(repo => repo.GetCartByUserIdAsync(userId), Times.Once);
        }

        [Fact]
        public async Task MergeCartAsync_WhenItemAlreadyInCart_UpdatesWithCombinedQuantity()
        {
            Guid userId = Guid.NewGuid();
            Cart cart = new Cart
            {
                Id = Guid.NewGuid(),
                UserId = userId
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .With(p => p.QuantityInStock, 10)
                .With(p => p.UnitPrice, 450m)
                .Create();

            CartItem existingItem = new CartItem
            {
                Id = Guid.NewGuid(),
                CartId = cart.Id,
                ProductId = product.Id,
                Quantity = 2
            };

            List<CartItemAddRequest> cartItems = new List<CartItemAddRequest>
            {
                new CartItemAddRequest { ProductId = product.Id, Quantity = 2 }
            };

            int expectedCombinedQuantity = existingItem.Quantity + cartItems[0].Quantity;
            string blobName = product.ProductImagePath;
            string expectedImageUrl = $"{ProductImagesBaseUrl}{blobName}";

            CartResponse cartFromRepo = new CartResponse
            {
                CartId = cart.Id,
                UserId = userId,
                CartItems = new List<CartItemResponse>
                {
                    CreateExpectedCartItemResponse(product, expectedCombinedQuantity, blobName)
                },
                CartTotal = expectedCombinedQuantity * product.UnitPrice,
                TotalItems = expectedCombinedQuantity
            };

            CartResponse cartResponseExpected = CreateExpectedCartResponse(
                cartFromRepo,
                new List<string> { expectedImageUrl });

            _cartRepositoryMock
                .Setup(repo => repo.GetOrCreateCartAsync(userId))
                .ReturnsAsync(cart);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _cartRepositoryMock
                .Setup(repo => repo.GetCartItemAsync(userId, product.Id))
                .ReturnsAsync(existingItem);

            _cartRepositoryMock
                .Setup(repo => repo.UpdateCartItemQuantityAsync(existingItem, expectedCombinedQuantity))
                .ReturnsAsync((CartItem item, int qty) =>
                {
                    item.Quantity = qty;
                    return item;
                });

            _cartRepositoryMock
                .Setup(repo => repo.GetCartByUserIdAsync(userId))
                .ReturnsAsync(cartFromRepo);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, blobName))
                .Returns(expectedImageUrl);

            CartResponse cartResponseActual = await _cartService.MergeCartAsync(userId, cartItems);

            cartResponseActual.Should().NotBeNull();
            cartResponseActual.Should().BeEquivalentTo(cartResponseExpected);

            _cartRepositoryMock.Verify(repo => repo.UpdateCartItemQuantityAsync(existingItem, expectedCombinedQuantity), Times.Once);
            _cartRepositoryMock.Verify(repo => repo.AddCartItemAsync(It.IsAny<CartItem>()), Times.Never);
            _cartRepositoryMock.Verify(repo => repo.GetCartByUserIdAsync(userId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, blobName), Times.Once);
        }

        #endregion

        #region Helpers

        private static CartResponse CreateExpectedCartResponse(CartResponse cartFromRepo, List<string> expectedImageUrls)
        {
            List<CartItemResponse> expectedItems = cartFromRepo.CartItems
                .Select((item, index) => new CartItemResponse
                {
                    ProductId = item.ProductId,
                    ProductName = item.ProductName,
                    ProductImagePath = expectedImageUrls[index],
                    Quantity = item.Quantity,
                    UnitPrice = item.UnitPrice,
                    TotalPrice = item.TotalPrice
                })
                .ToList();

            return new CartResponse
            {
                CartId = cartFromRepo.CartId,
                UserId = cartFromRepo.UserId,
                CartItems = expectedItems,
                CartTotal = cartFromRepo.CartTotal,
                TotalItems = cartFromRepo.TotalItems
            };
        }

        private static CartItemResponse CreateExpectedCartItemResponse(
            Product product,
            int quantity,
            string expectedImageUrl)
        {
            return new CartItemResponse
            {
                ProductId = product.Id,
                ProductName = product.Name,
                ProductImagePath = expectedImageUrl,
                Quantity = quantity,
                UnitPrice = product.UnitPrice,
                TotalPrice = quantity * product.UnitPrice
            };
        }

        #endregion
    }
}
