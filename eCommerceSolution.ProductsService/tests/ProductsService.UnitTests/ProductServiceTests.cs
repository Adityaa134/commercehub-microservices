using AutoFixture;
using AutoMapper;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using ProductsService.Core.Constants;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.Domain.RepositoryContracts;
using ProductsService.Core.DTO;
using ProductsService.Core.Exceptions;
using ProductsService.Core.Mappers;
using ProductsService.Core.Options;
using ProductsService.Core.ServiceContracts;
using ProductsService.Core.Services;

namespace ProductsService.UnitTests
{
    public class ProductServiceTests
    {
        private const string ProductImagesBaseUrl = "https://storage.example.com/product-images/";
        private const int LowStockThreshold = 5;

        private readonly IFixture _fixture;
        private readonly IMapper _mapper;
        private readonly Mock<IProductRepository> _productRepositoryMock;
        private readonly Mock<ICategoryRepository> _categoryRepositoryMock;
        private readonly Mock<IImageService> _imageServiceMock;
        private readonly IProductService _productService;

        public ProductServiceTests()
        {
            _fixture = new Fixture();
            // Skip circular references in entities so AutoFixture doesn't throw
            _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
                .ForEach(b => _fixture.Behaviors.Remove(b));
            _fixture.Behaviors.Add(new OmitOnRecursionBehavior());

            // Build a real IMapper using DI (AutoMapper 16 needs logging registered)
            ServiceCollection services = new ServiceCollection();
            services.AddLogging();
            services.AddAutoMapper(cfg => { }, typeof(ProductMappingProfile).Assembly);
            ServiceProvider serviceProvider = services.BuildServiceProvider();
            _mapper = serviceProvider.GetRequiredService<IMapper>();

            _productRepositoryMock = new Mock<IProductRepository>();
            _categoryRepositoryMock = new Mock<ICategoryRepository>();
            _imageServiceMock = new Mock<IImageService>();
            _productService = new ProductService(
                _mapper,
                _productRepositoryMock.Object,
                _categoryRepositoryMock.Object,
                _imageServiceMock.Object,
                Options.Create(new ProductSettings { LowStockThreshold = LowStockThreshold }));
        }

        #region GetProductByIdAdminAsync

        [Fact]
        public async Task GetProductByIdAdminAsync_WithValidId_ReturnsProductResponse()
        {
            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .Create();

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";

            ProductResponse productResponseExpected = CreateExpectedProductResponse(product, expectedImageUrl);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(product.Id))
                .ReturnsAsync(product);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            ProductResponse productResponseActual = await _productService.GetProductByIdAdminAsync(product.Id);

            productResponseActual.Should().NotBeNull();
            productResponseActual.Should().BeEquivalentTo(productResponseExpected);

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(product.Id), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        [Fact]
        public async Task GetProductByIdAdminAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid productId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _productService.GetProductByIdAdminAsync(productId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Product Id cannot be empty.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetProductByIdAdminAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid productId = Guid.NewGuid();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(productId))
                .ReturnsAsync((Product?)null);

            Func<Task> action = async () =>
            {
                await _productService.GetProductByIdAdminAsync(productId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(productId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region GetProductByIdAsync

        [Fact]
        public async Task GetProductByIdAsync_WithValidId_ReturnsProductResponse()
        {
            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, true)
                .Create();

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            ProductResponse productResponseExpected = CreateExpectedProductResponse(product, expectedImageUrl);

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(product.Id))
                .ReturnsAsync(product);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            ProductResponse productResponseActual = await _productService.GetProductByIdAsync(product.Id);

            productResponseActual.Should().NotBeNull();
            productResponseActual.Should().BeEquivalentTo(productResponseExpected);

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(product.Id), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        [Fact]
        public async Task GetProductByIdAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid productId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _productService.GetProductByIdAsync(productId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Product Id cannot be empty.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetProductByIdAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid productId = Guid.NewGuid();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAsync(productId))
                .ReturnsAsync((Product?)null);

            Func<Task> action = async () =>
            {
                await _productService.GetProductByIdAsync(productId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAsync(productId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region AddProductAsync

        [Fact]
        public async Task AddProductAsync_WithValidRequest_AddsProductAndReturnsResponse()
        {
            Category category = _fixture.Build<Category>()
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategory, (Category?)null)
                .Create();
            IFormFile imageFile = CreateMockFormFile("gaming mouse.jpg");
            ProductAddRequest request = new ProductAddRequest
            {
                ProductName = "  Gaming Mouse  ",
                Description = "  RGB wireless gaming mouse  ",
                IsActive = true,
                UnitPrice = 2499m,
                CategoryId = category.Id,
                QuantityInStock = 15,
                ProductImage = imageFile
            };

            string uploadedBlobName = "gaming-mouse-uploaded.jpg";
            string expectedImageUrl = $"{ProductImagesBaseUrl}{uploadedBlobName}";

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(request.CategoryId))
                .ReturnsAsync(category);

            _productRepositoryMock
                .Setup(repo => repo.IsProductNameExistAsync(request.ProductName, null))
                .ReturnsAsync(false);

            _imageServiceMock
                .Setup(img => img.UploadImageAsync(
                    It.IsAny<Stream>(),
                    It.Is<string>(fileName => fileName.StartsWith("gaming-mouse-") && fileName.EndsWith(".jpg")),
                    BlobContainers.ProductImages))
                .ReturnsAsync(uploadedBlobName);

            // Return the same Product passed into the repo, just like EF Core does
            _productRepositoryMock
                .Setup(repo => repo.AddProductAsync(It.IsAny<Product>()))
                .ReturnsAsync((Product p) => p);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, uploadedBlobName))
                .Returns(expectedImageUrl);

            ProductResponse productResponseActual = await _productService.AddProductAsync(request);

            productResponseActual.Should().NotBeNull();
            productResponseActual.ProductName.Should().Be("Gaming Mouse");
            productResponseActual.Description.Should().Be("RGB wireless gaming mouse");
            productResponseActual.UnitPrice.Should().Be(request.UnitPrice);
            productResponseActual.QuantityInStock.Should().Be(request.QuantityInStock);
            productResponseActual.CategoryId.Should().Be(request.CategoryId);
            productResponseActual.IsActive.Should().BeTrue();
            productResponseActual.IsLowStock.Should().BeFalse();
            productResponseActual.ProductImagePath.Should().Be(expectedImageUrl);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(request.CategoryId), Times.Once);
            _productRepositoryMock.Verify(repo => repo.IsProductNameExistAsync(request.ProductName, null), Times.Once);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), BlobContainers.ProductImages), Times.Once);
            _productRepositoryMock.Verify(repo => repo.AddProductAsync(It.IsAny<Product>()), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, uploadedBlobName), Times.Once);
        }

        [Fact]
        public async Task AddProductAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            ProductAddRequest request = _fixture.Build<ProductAddRequest>()
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, CreateMockFormFile("product.jpg"))
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(request.CategoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _productService.AddProductAsync(request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _productRepositoryMock.Verify(repo => repo.IsProductNameExistAsync(It.IsAny<string>(), It.IsAny<Guid?>()), Times.Never);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.AddProductAsync(It.IsAny<Product>()), Times.Never);
        }

        [Fact]
        public async Task AddProductAsync_WhenProductNameExists_ThrowsConflictException()
        {
            Category category = _fixture.Build<Category>()
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategory, (Category?)null)
                .Create();
            ProductAddRequest request = _fixture.Build<ProductAddRequest>()
                .With(r => r.CategoryId, category.Id)
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, CreateMockFormFile("product.jpg"))
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(request.CategoryId))
                .ReturnsAsync(category);

            _productRepositoryMock
                .Setup(repo => repo.IsProductNameExistAsync(request.ProductName, null))
                .ReturnsAsync(true);

            Func<Task> action = async () =>
            {
                await _productService.AddProductAsync(request);
            };

            await action.Should().ThrowAsync<ConflictException>()
                .WithMessage("A product with this name already exists.");

            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.AddProductAsync(It.IsAny<Product>()), Times.Never);
        }

        #endregion

        #region IsProductExistAsync

        [Fact]
        public async Task IsProductExistAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid productId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _productService.IsProductExistAsync(productId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Product Id cannot be empty.");

            _productRepositoryMock.Verify(repo => repo.IsProductExistAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task IsProductExistAsync_WhenProductExists_ReturnsTrue()
        {
            Guid productId = Guid.NewGuid();

            _productRepositoryMock
                .Setup(repo => repo.IsProductExistAsync(productId))
                .ReturnsAsync(true);

            bool exists = await _productService.IsProductExistAsync(productId);

            exists.Should().BeTrue();
            _productRepositoryMock.Verify(repo => repo.IsProductExistAsync(productId), Times.Once);
        }

        [Fact]
        public async Task IsProductExistAsync_WhenProductDoesNotExist_ReturnsFalse()
        {
            Guid productId = Guid.NewGuid();

            _productRepositoryMock
                .Setup(repo => repo.IsProductExistAsync(productId))
                .ReturnsAsync(false);

            bool exists = await _productService.IsProductExistAsync(productId);

            exists.Should().BeFalse();
            _productRepositoryMock.Verify(repo => repo.IsProductExistAsync(productId), Times.Once);
        }

        #endregion

        #region GetProductsByIdsAsync

        [Fact]
        public async Task GetProductsByIdsAsync_WhenIdsIsEmpty_ThrowsBusinessValidationException()
        {
            List<Guid> productIds = new List<Guid>();

            Func<Task> action = async () =>
            {
                await _productService.GetProductsByIdsAsync(productIds);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("At least one ProductId must be provided.");

            _productRepositoryMock.Verify(repo => repo.GetProductsByIdsAsync(It.IsAny<List<Guid>>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsByIdsAsync_WithValidIds_ReturnsProductsList()
        {
            List<Guid> productIds = new List<Guid> { Guid.NewGuid(), Guid.NewGuid() };
            List<ProductBatchResponse> batchProducts = new List<ProductBatchResponse>
            {
                new ProductBatchResponse
                {
                    ProductId = productIds[0],
                    ProductName = "Product One",
                    ProductImageUrl = "prod-1.jpg",
                    UnitPrice = 499m,
                    QuantityInStock = 10,
                    IsActive = true
                },
                new ProductBatchResponse
                {
                    ProductId = productIds[1],
                    ProductName = "Product Two",
                    ProductImageUrl = "prod-2.jpg",
                    UnitPrice = 999m,
                    QuantityInStock = 5,
                    IsActive = true
                }
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsByIdsAsync(productIds))
                .ReturnsAsync(batchProducts);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, "prod-1.jpg"))
                .Returns($"{ProductImagesBaseUrl}prod-1.jpg");

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, "prod-2.jpg"))
                .Returns($"{ProductImagesBaseUrl}prod-2.jpg");

            List<ProductBatchResponse> result = await _productService.GetProductsByIdsAsync(productIds);

            result.Should().HaveCount(2);
            result[0].ProductImageUrl.Should().Be($"{ProductImagesBaseUrl}prod-1.jpg");
            result[1].ProductImageUrl.Should().Be($"{ProductImagesBaseUrl}prod-2.jpg");

            _productRepositoryMock.Verify(repo => repo.GetProductsByIdsAsync(productIds), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, It.IsAny<string>()), Times.Exactly(2));
        }

        [Fact]
        public async Task GetProductsByIdsAsync_WhenNoProductsMatch_ReturnsEmptyList()
        {
            List<Guid> productIds = new List<Guid> { Guid.NewGuid() };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsByIdsAsync(productIds))
                .ReturnsAsync(new List<ProductBatchResponse>());

            List<ProductBatchResponse> result = await _productService.GetProductsByIdsAsync(productIds);

            result.Should().NotBeNull().And.BeEmpty();

            _productRepositoryMock.Verify(repo => repo.GetProductsByIdsAsync(productIds), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region UpdateProductAsync

        [Fact]
        public async Task UpdateProductAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid productId = Guid.Empty;
            ProductUpdateRequest request = _fixture.Build<ProductUpdateRequest>()
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, (IFormFile?)null)
                .Create();

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductAsync(productId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Product Id cannot be empty.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid productId = Guid.NewGuid();
            ProductUpdateRequest request = _fixture.Build<ProductUpdateRequest>()
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, (IFormFile?)null)
                .Create();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(productId))
                .ReturnsAsync((Product?)null);

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductAsync(productId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.UpdateProductAsync(It.IsAny<Product>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            Product existingProduct = _fixture.Create<Product>();
            ProductUpdateRequest request = _fixture.Build<ProductUpdateRequest>()
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, (IFormFile?)null)
                .Create();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(existingProduct.Id))
                .ReturnsAsync(existingProduct);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(request.CategoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductAsync(existingProduct.Id, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _productRepositoryMock.Verify(repo => repo.IsProductNameExistAsync(It.IsAny<string>(), It.IsAny<Guid?>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.UpdateProductAsync(It.IsAny<Product>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductAsync_WhenProductNameExists_ThrowsConflictException()
        {
            Product existingProduct = _fixture.Build<Product>()
                .With(p => p.IsActive, true)
                .Create();

            Category category = _fixture.Build<Category>()
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategory, (Category?)null)
                .Create();

            ProductUpdateRequest request = _fixture.Build<ProductUpdateRequest>()
                .With(r => r.CategoryId, category.Id)
                .With(r => r.UnitPrice, 999m)
                .With(r => r.ProductImage, (IFormFile?)null)
                .Create();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(existingProduct.Id))
                .ReturnsAsync(existingProduct);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(category.Id))
                .ReturnsAsync(category);

            _productRepositoryMock
                .Setup(repo => repo.IsProductNameExistAsync(request.ProductName, existingProduct.Id))
                .ReturnsAsync(true);

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductAsync(existingProduct.Id, request);
            };

            await action.Should().ThrowAsync<ConflictException>()
                .WithMessage("A product with this name already exists.");

            _imageServiceMock.Verify(img => img.ReplaceImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.UpdateProductAsync(It.IsAny<Product>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductAsync_WithoutNewImage_UpdatesProductWithoutReplacingImage()
        {
            string existingBlobName = "existing-product.jpg";
            string expectedImageUrl = $"{ProductImagesBaseUrl}{existingBlobName}";

            Product existingProduct = _fixture.Build<Product>()
                .With(p => p.ProductImagePath, existingBlobName)
                .With(p => p.IsActive, true)
                .Create();

            Category newCategory = _fixture.Build<Category>()
                .With(c => c.Name, "Accessories")
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategory, (Category?)null)
                .Create();

            ProductUpdateRequest request = new ProductUpdateRequest
            {
                ProductName = "  Updated Mouse  ",
                Description = "  Ergonomic wireless mouse  ",
                UnitPrice = 1499m,
                CategoryId = newCategory.Id,
                QuantityInStock = 25,
                ProductImage = null
            };

            ProductResponse expectedResponse = CreateExpectedProductResponse(existingProduct, expectedImageUrl);
            expectedResponse.ProductName = "Updated Mouse";
            expectedResponse.Description = "Ergonomic wireless mouse";
            expectedResponse.UnitPrice = request.UnitPrice;
            expectedResponse.QuantityInStock = request.QuantityInStock;
            expectedResponse.IsLowStock = request.QuantityInStock <= LowStockThreshold;
            expectedResponse.CategoryId = newCategory.Id;
            expectedResponse.CategoryName = newCategory.Name;

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(existingProduct.Id))
                .ReturnsAsync(existingProduct);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(newCategory.Id))
                .ReturnsAsync(newCategory);

            _productRepositoryMock
                .Setup(repo => repo.IsProductNameExistAsync(request.ProductName, existingProduct.Id))
                .ReturnsAsync(false);

            _productRepositoryMock
                .Setup(repo => repo.UpdateProductAsync(It.IsAny<Product>()))
                .ReturnsAsync((Product p) => p);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, existingBlobName))
                .Returns(expectedImageUrl);

            ProductResponse actualResponse = await _productService.UpdateProductAsync(existingProduct.Id, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _imageServiceMock.Verify(img => img.ReplaceImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.UpdateProductAsync(It.IsAny<Product>()), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, existingBlobName), Times.Once);
        }

        [Fact]
        public async Task UpdateProductAsync_WithNewImage_ReplacesImageAndUpdatesProduct()
        {
            string oldBlobName = "old-product.jpg";
            string newBlobName = "new-product-uploaded.jpg";
            string expectedImageUrl = $"{ProductImagesBaseUrl}{newBlobName}";

            Product existingProduct = _fixture.Build<Product>()
                .With(p => p.ProductImagePath, oldBlobName)
                .With(p => p.IsActive, true)
                .Create();

            Category category = _fixture.Build<Category>()
                .With(c => c.Name, "Electronics")
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategory, (Category?)null)
                .Create();

            ProductUpdateRequest request = new ProductUpdateRequest
            {
                ProductName = "  Updated Keyboard  ",
                Description = "  Mechanical keyboard  ",
                UnitPrice = 3499m,
                CategoryId = category.Id,
                QuantityInStock = 12,
                ProductImage = CreateMockFormFile("new keyboard.jpg")
            };

            ProductResponse expectedResponse = CreateExpectedProductResponse(existingProduct, expectedImageUrl);
            expectedResponse.ProductName = "Updated Keyboard";
            expectedResponse.Description = "Mechanical keyboard";
            expectedResponse.UnitPrice = request.UnitPrice;
            expectedResponse.QuantityInStock = request.QuantityInStock;
            expectedResponse.IsLowStock = request.QuantityInStock <= LowStockThreshold;
            expectedResponse.CategoryId = category.Id;
            expectedResponse.CategoryName = category.Name;

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(existingProduct.Id))
                .ReturnsAsync(existingProduct);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(category.Id))
                .ReturnsAsync(category);

            _productRepositoryMock
                .Setup(repo => repo.IsProductNameExistAsync(request.ProductName, existingProduct.Id))
                .ReturnsAsync(false);

            _imageServiceMock
                .Setup(img => img.ReplaceImageAsync(
                    It.IsAny<Stream>(),
                    It.Is<string>(fileName => fileName.StartsWith("new-keyboard-") && fileName.EndsWith(".jpg")),
                    oldBlobName,
                    BlobContainers.ProductImages))
                .ReturnsAsync(newBlobName);

            _productRepositoryMock
                .Setup(repo => repo.UpdateProductAsync(It.IsAny<Product>()))
                .ReturnsAsync((Product p) => p);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, newBlobName))
                .Returns(expectedImageUrl);

            ProductResponse actualResponse = await _productService.UpdateProductAsync(existingProduct.Id, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _imageServiceMock.Verify(img => img.ReplaceImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), oldBlobName, BlobContainers.ProductImages), Times.Once);
            _productRepositoryMock.Verify(repo => repo.UpdateProductAsync(It.IsAny<Product>()), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, newBlobName), Times.Once);
        }

        #endregion

        #region UpdateProductStatusAsync

        [Fact]
        public async Task UpdateProductStatusAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid productId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductStatusAsync(productId, true);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Product Id cannot be empty.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
            _productRepositoryMock.Verify(repo => repo.UpdateProductStatusAsync(It.IsAny<Guid>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductStatusAsync_WhenProductNotFound_ThrowsNotFoundException()
        {
            Guid productId = Guid.NewGuid();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(productId))
                .ReturnsAsync((Product?)null);

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductStatusAsync(productId, true);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Product not found.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(productId), Times.Once);
            _productRepositoryMock.Verify(repo => repo.UpdateProductStatusAsync(It.IsAny<Guid>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductStatusAsync_WhenActivatingWithInactiveCategory_ThrowsBusinessValidationException()
        {
            Category inactiveCategory = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = false
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.CategoryId, inactiveCategory.Id)
                .With(p => p.Category, inactiveCategory)
                .With(p => p.IsActive, false)
                .Create();

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(product.Id))
                .ReturnsAsync(product);

            Func<Task> action = async () =>
            {
                await _productService.UpdateProductStatusAsync(product.Id, true);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Cannot activate a product whose parent category is inactive.");

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(product.Id), Times.Once);
            _productRepositoryMock.Verify(repo => repo.UpdateProductStatusAsync(It.IsAny<Guid>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task UpdateProductStatusAsync_WhenActivatingWithActiveCategory_UpdatesStatus()
        {
            Category activeCategory = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.CategoryId, activeCategory.Id)
                .With(p => p.Category, activeCategory)
                .With(p => p.IsActive, false)
                .Create();

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            ProductResponse expectedResponse = CreateExpectedProductResponse(product, expectedImageUrl);
            expectedResponse.IsActive = true;

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(product.Id))
                .ReturnsAsync(product);

            _productRepositoryMock
                .Setup(repo => repo.UpdateProductStatusAsync(product.Id, true))
                .ReturnsAsync(true);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            ProductResponse actualResponse = await _productService.UpdateProductStatusAsync(product.Id, true);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(product.Id), Times.Once);
            _productRepositoryMock.Verify(repo => repo.UpdateProductStatusAsync(product.Id, true), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        [Fact]
        public async Task UpdateProductStatusAsync_WhenDeactivatingProduct_DeactivateProduct()
        {
            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product product = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, true)
                .Create();

            string expectedImageUrl = $"{ProductImagesBaseUrl}{product.ProductImagePath}";
            ProductResponse expectedResponse = CreateExpectedProductResponse(product, expectedImageUrl);
            expectedResponse.IsActive = false;

            _productRepositoryMock
                .Setup(repo => repo.GetProductByIdAdminAsync(product.Id))
                .ReturnsAsync(product);

            _productRepositoryMock
                .Setup(repo => repo.UpdateProductStatusAsync(product.Id, false))
                .ReturnsAsync(true);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath))
                .Returns(expectedImageUrl);

            ProductResponse actualResponse = await _productService.UpdateProductStatusAsync(product.Id, false);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _productRepositoryMock.Verify(repo => repo.GetProductByIdAdminAsync(product.Id), Times.Once);
            _productRepositoryMock.Verify(repo => repo.UpdateProductStatusAsync(product.Id, false), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, product.ProductImagePath), Times.Once);
        }

        #endregion

        #region GetProductsAsync

        [Fact]
        public async Task GetProductsAsync_WhenMinPriceGreaterThanMaxPrice_ThrowsBusinessValidationException()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                MinPrice = 500m,
                MaxPrice = 100m
            };

            Func<Task> action = async () =>
            {
                await _productService.GetProductsAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Minimum price cannot be greater than maximum price.");

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsAsync_WhenMinPriceNegative_ThrowsBusinessValidationException()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                MinPrice = -10m
            };

            Func<Task> action = async () =>
            {
                await _productService.GetProductsAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Minimum price cannot be negative.");

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsAsync_WhenMaxPriceNegative_ThrowsBusinessValidationException()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                MaxPrice = -10m
            };

            Func<Task> action = async () =>
            {
                await _productService.GetProductsAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Maximum price cannot be negative.");

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsAsync_WhenMinRatingOutOfRange_ThrowsBusinessValidationException()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                MinRating = 6m
            };

            Func<Task> action = async () =>
            {
                await _productService.GetProductsAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Minimum rating must be between 0 and 5.");

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(It.IsAny<ProductQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsAsync_WithValidParameters_ReturnsProducts()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                Page = 1,
                Limit = 12,
                MinPrice = 100m,
                MaxPrice = 5000m,
                MinRating = 4.0m
            };

            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product firstProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, true)
                .Create();

            Product secondProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, true)
                .Create();

            List<Product> products = new List<Product> { firstProduct, secondProduct };

            string firstImageUrl = $"{ProductImagesBaseUrl}{firstProduct.ProductImagePath}";
            string secondImageUrl = $"{ProductImagesBaseUrl}{secondProduct.ProductImagePath}";

            List<ProductResponse> expectedProducts = new List<ProductResponse>
            {
                CreateExpectedProductResponse(firstProduct, firstImageUrl),
                CreateExpectedProductResponse(secondProduct, secondImageUrl)
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsAsync(parameters))
                .ReturnsAsync((products, 30));

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, firstProduct.ProductImagePath))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, secondProduct.ProductImagePath))
                .Returns(secondImageUrl);

            PagedResult<ProductResponse> result = await _productService.GetProductsAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEquivalentTo(expectedProducts);
            result.TotalCount.Should().Be(30);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            result.TotalPages.Should().Be(3);
            result.HasNextPage.Should().BeTrue();
            result.HasPreviousPage.Should().BeFalse();

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(parameters), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, It.IsAny<string>()), Times.Exactly(2));
        }

        [Fact]
        public async Task GetProductsAsync_WhenNoProductsMatch_ReturnsEmptyProducts()
        {
            ProductQueryParameters parameters = new ProductQueryParameters
            {
                Page = 1,
                Limit = 12,
                Search = "NonExistentProduct"
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsAsync(parameters))
                .ReturnsAsync((new List<Product>(), 0));

            PagedResult<ProductResponse> result = await _productService.GetProductsAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEmpty();
            result.TotalCount.Should().Be(0);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            result.TotalPages.Should().Be(0);
            result.HasNextPage.Should().BeFalse();
            result.HasPreviousPage.Should().BeFalse();

            _productRepositoryMock.Verify(repo => repo.GetProductsAsync(parameters), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region GetProductsAdminAsync

        [Fact]
        public async Task GetProductsAdminAsync_WithInvalidStatus_ThrowsBusinessValidationException()
        {
            AdminProductQueryParameters parameters = new AdminProductQueryParameters
            {
                Status = "unknown"
            };

            Func<Task> action = async () =>
            {
                await _productService.GetProductsAdminAsync(parameters);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Invalid status filter");

            _productRepositoryMock.Verify(repo => repo.GetProductsAdminAsync(It.IsAny<AdminProductQueryParameters>()), Times.Never);
        }

        [Fact]
        public async Task GetProductsAdminAsync_WithValidParameters_ReturnsProducts()
        {
            AdminProductQueryParameters parameters = new AdminProductQueryParameters
            {
                Page = 1,
                Limit = 12,
                Status = "  LowStock  "
            };

            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product lowStockProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.QuantityInStock, LowStockThreshold)
                .With(p => p.IsActive, true)
                .Create();

            Product inStockProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.QuantityInStock, LowStockThreshold + 10)
                .With(p => p.IsActive, false)
                .Create();

            List<Product> products = new List<Product> { lowStockProduct, inStockProduct };

            string firstImageUrl = $"{ProductImagesBaseUrl}{lowStockProduct.ProductImagePath}";
            string secondImageUrl = $"{ProductImagesBaseUrl}{inStockProduct.ProductImagePath}";

            List<ProductResponse> expectedProducts = new List<ProductResponse>
            {
                CreateExpectedProductResponse(lowStockProduct, firstImageUrl),
                CreateExpectedProductResponse(inStockProduct, secondImageUrl)
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsAdminAsync(parameters))
                .ReturnsAsync((products, 2));

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, lowStockProduct.ProductImagePath))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, inStockProduct.ProductImagePath))
                .Returns(secondImageUrl);

            PagedResult<ProductResponse> result = await _productService.GetProductsAdminAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEquivalentTo(expectedProducts);
            result.Items[0].IsLowStock.Should().BeTrue();
            result.Items[1].IsLowStock.Should().BeFalse();
            result.TotalCount.Should().Be(2);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            result.TotalPages.Should().Be(1);
            parameters.Status.Should().Be("lowstock");

            _productRepositoryMock.Verify(repo => repo.GetProductsAdminAsync(parameters), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, It.IsAny<string>()), Times.Exactly(2));
        }

        [Fact]
        public async Task GetProductsAdminAsync_WithDefaultStatus_ReturnsAllProducts()
        {
            AdminProductQueryParameters parameters = new AdminProductQueryParameters();

            Category category = new Category
            {
                Id = Guid.NewGuid(),
                Name = "Electronics",
                IsActive = true
            };

            Product activeProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, true)
                .Create();

            Product inactiveProduct = _fixture.Build<Product>()
                .With(p => p.CategoryId, category.Id)
                .With(p => p.Category, category)
                .With(p => p.IsActive, false)
                .Create();

            List<Product> products = new List<Product> { activeProduct, inactiveProduct };

            string firstImageUrl = $"{ProductImagesBaseUrl}{activeProduct.ProductImagePath}";
            string secondImageUrl = $"{ProductImagesBaseUrl}{inactiveProduct.ProductImagePath}";

            List<ProductResponse> expectedProducts = new List<ProductResponse>
            {
                CreateExpectedProductResponse(activeProduct, firstImageUrl),
                CreateExpectedProductResponse(inactiveProduct, secondImageUrl)
            };

            _productRepositoryMock
                .Setup(repo => repo.GetProductsAdminAsync(parameters))
                .ReturnsAsync((products, 2));

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, activeProduct.ProductImagePath))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.ProductImages, inactiveProduct.ProductImagePath))
                .Returns(secondImageUrl);

            PagedResult<ProductResponse> result = await _productService.GetProductsAdminAsync(parameters);

            result.Should().NotBeNull();
            result.Items.Should().BeEquivalentTo(expectedProducts);
            result.TotalCount.Should().Be(2);
            result.Page.Should().Be(1);
            result.Limit.Should().Be(12);
            parameters.Status.Should().BeNull();

            _productRepositoryMock.Verify(repo => repo.GetProductsAdminAsync(parameters), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.ProductImages, It.IsAny<string>()), Times.Exactly(2));
        }

        #endregion

        #region Helpers

        private static IFormFile CreateMockFormFile(string fileName, long length = 1024)
        {
            Mock<IFormFile> fileMock = new Mock<IFormFile>();
            fileMock.Setup(f => f.FileName).Returns(fileName);
            fileMock.Setup(f => f.Length).Returns(length);
            fileMock.Setup(f => f.OpenReadStream()).Returns(() => new MemoryStream(new byte[] { 1, 2, 3 }));
            return fileMock.Object;
        }

        private static ProductResponse CreateExpectedProductResponse(Product product, string expectedImageUrl)
        {
            return new ProductResponse
            {
                ProductId = product.Id,
                ProductName = product.Name,
                Description = product.Description,
                ProductImagePath = expectedImageUrl,
                UnitPrice = product.UnitPrice,
                QuantityInStock = product.QuantityInStock,
                CategoryId = product.CategoryId,
                CategoryName = product.Category?.Name ?? string.Empty,
                AverageRating = product.AverageRating,
                TotalRatings = product.TotalRatings,
                IsLowStock = product.QuantityInStock <= LowStockThreshold,
                IsActive = product.IsActive,
                CreatedAt = product.CreatedAt
            };
        }

        #endregion
    }
}
