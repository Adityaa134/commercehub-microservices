using AutoMapper;
using Microsoft.Extensions.Options;
using ProductsService.Core.Constants;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.Domain.RepositoryContracts;
using ProductsService.Core.DTO;
using ProductsService.Core.Exceptions;
using ProductsService.Core.Options;
using ProductsService.Core.ServiceContracts;

namespace ProductsService.Core.Services
{
    public class ProductService : IProductService
    {
        private readonly IMapper _mapper;
        private readonly IProductRepository _productRepository;
        private readonly ICategoryRepository _categoryRepository;
        private readonly IImageService _imageService;
        private readonly ProductSettings _productSettings;

        public ProductService(
            IMapper mapper,
            IProductRepository productRepository,
            ICategoryRepository categoryRepository,
            IImageService imageService,
            IOptions<ProductSettings> productSettingsOptions)
        {
            _mapper = mapper;
            _productRepository = productRepository;
            _categoryRepository = categoryRepository;
            _imageService = imageService;
            _productSettings = productSettingsOptions.Value;
        }

        public async Task<ProductResponse> AddProductAsync(ProductAddRequest productAddRequest)
        {
            Category? category = await _categoryRepository.GetCategoryByIdAdminAsync(productAddRequest.CategoryId);
            if (category == null)
                throw new NotFoundException("Category not found.");

            if (productAddRequest.IsActive && (!category.IsActive || (category.ParentCategory != null && !category.ParentCategory.IsActive)))
                throw new BusinessValidationException("Cannot create an active product under an inactive category.");

            bool isNameDuplicate = await _productRepository.IsProductNameExistAsync(productAddRequest.ProductName);
            if (isNameDuplicate)
                throw new ConflictException("A product with this name already exists.");

            Product product = _mapper.Map<ProductAddRequest, Product>(productAddRequest);

            string originalName = Path.GetFileNameWithoutExtension(productAddRequest.ProductImage.FileName).Trim().Replace(" ", "-");
            string extension = Path.GetExtension(productAddRequest.ProductImage.FileName);
            string fileName = $"{originalName}-{Guid.NewGuid()}{extension}";

            using (Stream stream = productAddRequest.ProductImage.OpenReadStream())
            {
                string blobName = await _imageService.UploadImageAsync(stream, fileName, BlobContainers.ProductImages);
                product.ProductImagePath = blobName;
            }

            await _productRepository.AddProductAsync(product);

            ProductResponse response = _mapper.Map<Product, ProductResponse>(product);
            response.ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, response.ProductImagePath);
            response.IsLowStock = product.QuantityInStock <= _productSettings.LowStockThreshold;
            return response;
        }

        public async Task<ProductResponse> GetProductByIdAsync(Guid productId)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product Id cannot be empty.");

            Product? product = await _productRepository.GetProductByIdAsync(productId);
            if (product == null)
                throw new NotFoundException("Product not found.");

            ProductResponse response = _mapper.Map<Product, ProductResponse>(product);
            response.ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, response.ProductImagePath);
            response.IsLowStock = product.QuantityInStock <= _productSettings.LowStockThreshold;
            return response;
        }

        public async Task<ProductResponse> GetProductByIdAdminAsync(Guid productId)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product Id cannot be empty.");

            Product? product = await _productRepository.GetProductByIdAdminAsync(productId);
            if (product == null)
                throw new NotFoundException("Product not found.");

            ProductResponse response = _mapper.Map<Product, ProductResponse>(product);
            response.ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, response.ProductImagePath);
            response.IsLowStock = product.QuantityInStock <= _productSettings.LowStockThreshold;
            return response;
        }

        public async Task<ProductResponse> UpdateProductAsync(Guid productId, ProductUpdateRequest request)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product Id cannot be empty.");

            Product? existingProduct = await _productRepository.GetProductByIdAdminAsync(productId);
            if (existingProduct == null)
                throw new NotFoundException("Product not found.");

            Category? category = await _categoryRepository.GetCategoryByIdAdminAsync(request.CategoryId);
            if (category == null)
                throw new NotFoundException("Category not found.");

            bool isNameDuplicate = await _productRepository.IsProductNameExistAsync(request.ProductName, productId);
            if (isNameDuplicate)
                throw new ConflictException("A product with this name already exists.");

            _mapper.Map(request, existingProduct);
            existingProduct.Category = category;

            if (request.ProductImage != null && request.ProductImage.Length > 0)
            {
                string originalName = Path.GetFileNameWithoutExtension(request.ProductImage.FileName).Trim().Replace(" ", "-");
                string extension = Path.GetExtension(request.ProductImage.FileName);
                string newFileName = $"{originalName}-{Guid.NewGuid()}{extension}";

                using Stream stream = request.ProductImage.OpenReadStream();
                string newBlobName = await _imageService.ReplaceImageAsync(
                    stream,
                    newFileName,
                    existingProduct.ProductImagePath,
                    BlobContainers.ProductImages);

                existingProduct.ProductImagePath = newBlobName;
            }

            Product updatedProduct = await _productRepository.UpdateProductAsync(existingProduct);
            ProductResponse response = _mapper.Map<Product, ProductResponse>(updatedProduct);
            response.ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, response.ProductImagePath);
            response.IsLowStock = updatedProduct.QuantityInStock <= _productSettings.LowStockThreshold;
            return response;
        }

        public async Task<ProductResponse> UpdateProductStatusAsync(Guid productId, bool isActive)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product Id cannot be empty.");

            Product? product = await _productRepository.GetProductByIdAdminAsync(productId);
            if (product == null)
                throw new NotFoundException("Product not found.");

            if (isActive && product.Category != null &&
                (!product.Category.IsActive || (product.Category.ParentCategory != null && !product.Category.ParentCategory.IsActive)))
            {
                throw new BusinessValidationException("Cannot activate a product whose parent category is inactive.");
            }

            product.IsActive = isActive;
            await _productRepository.UpdateProductStatusAsync(productId, isActive);

            ProductResponse response = _mapper.Map<Product, ProductResponse>(product);
            response.ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, response.ProductImagePath);
            response.IsLowStock = product.QuantityInStock <= _productSettings.LowStockThreshold;
            return response;
        }

        public async Task<bool> IsProductExistAsync(Guid productId)
        {
            if (productId == Guid.Empty)
                throw new BusinessValidationException("Product Id cannot be empty.");

            return await _productRepository.IsProductExistAsync(productId);
        }

        public async Task<List<ProductBatchResponse>> GetProductsByIdsAsync(List<Guid> productIds)
        {
            if (productIds == null || productIds.Count == 0)
                throw new BusinessValidationException("At least one ProductId must be provided.");

            List<ProductBatchResponse> products = await _productRepository.GetProductsByIdsAsync(productIds);

            foreach (ProductBatchResponse product in products)
            {
                product.ProductImageUrl = _imageService.GetImageUrl(BlobContainers.ProductImages, product.ProductImageUrl);
            }

            return products;
        }

        public async Task<PagedResult<ProductResponse>> GetProductsAsync(ProductQueryParameters parameters)
        {
            if (parameters.MinPrice.HasValue && parameters.MaxPrice.HasValue && parameters.MinPrice.Value > parameters.MaxPrice.Value)
            {
                throw new BusinessValidationException("Minimum price cannot be greater than maximum price.");
            }

            if (parameters.MinPrice.HasValue && parameters.MinPrice.Value < 0)
            {
                throw new BusinessValidationException("Minimum price cannot be negative.");
            }

            if (parameters.MaxPrice.HasValue && parameters.MaxPrice.Value < 0)
            {
                throw new BusinessValidationException("Maximum price cannot be negative.");
            }

            if (parameters.MinRating.HasValue && (parameters.MinRating.Value < 0 || parameters.MinRating.Value > 5))
            {
                throw new BusinessValidationException("Minimum rating must be between 0 and 5.");
            }

            parameters.Page = parameters.Page > 0 ? (parameters.Page > 50 ? 50 : parameters.Page) : 1;
            parameters.Limit = parameters.Limit > 0 ? (parameters.Limit > 100 ? 100 : parameters.Limit) : 12;

            var (products, totalCount) = await _productRepository.GetProductsAsync(parameters);

            List<ProductResponse> mappedItems = _mapper.Map<List<Product>, List<ProductResponse>>(products);

            for (int i = 0; i < mappedItems.Count; i++)
            {
                mappedItems[i].ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, mappedItems[i].ProductImagePath);
                mappedItems[i].IsLowStock = products[i].QuantityInStock <= _productSettings.LowStockThreshold;
            }

            return new PagedResult<ProductResponse>
            {
                Items = mappedItems,
                TotalCount = totalCount,
                Page = parameters.Page,
                Limit = parameters.Limit
            };
        }

        public async Task<PagedResult<ProductResponse>> GetProductsAdminAsync(AdminProductQueryParameters parameters)
        {
            if (!string.IsNullOrWhiteSpace(parameters.Status))
            {
                string normalizedStatus = parameters.Status.Trim().ToLowerInvariant();
                if (normalizedStatus is not ("all" or "active" or "inactive" or "lowstock"))
                {
                    throw new BusinessValidationException("Invalid status filter");
                }

                parameters.Status = normalizedStatus;
            }

            parameters.Page = parameters.Page > 0 ? (parameters.Page > 50 ? 50 : parameters.Page) : 1;
            parameters.Limit = parameters.Limit > 0 ? (parameters.Limit > 100 ? 100 : parameters.Limit) : 12;

            var (products, totalCount) = await _productRepository.GetProductsAdminAsync(parameters);

            List<ProductResponse> mappedItems = _mapper.Map<List<Product>, List<ProductResponse>>(products);

            for (int i = 0; i < mappedItems.Count; i++)
            {
                mappedItems[i].ProductImagePath = _imageService.GetImageUrl(BlobContainers.ProductImages, mappedItems[i].ProductImagePath);
                mappedItems[i].IsLowStock = products[i].QuantityInStock <= _productSettings.LowStockThreshold;
            }

            return new PagedResult<ProductResponse>
            {
                Items = mappedItems,
                TotalCount = totalCount,
                Page = parameters.Page,
                Limit = parameters.Limit
            };
        }
    }
}
