using AutoFixture;
using AutoMapper;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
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
    public class CategoryServiceTests
    {
        private const string CategoryImagesBaseUrl = "https://storage.example.com/category-images/";

        private readonly IFixture _fixture;
        private readonly IMapper _mapper;
        private readonly Mock<ICategoryRepository> _categoryRepositoryMock;
        private readonly Mock<IImageService> _imageServiceMock;
        private readonly ICategoryService _categoryService;

        public CategoryServiceTests()
        {
            _fixture = new Fixture();
            _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
                .ForEach(b => _fixture.Behaviors.Remove(b));
            _fixture.Behaviors.Add(new OmitOnRecursionBehavior());

            ServiceCollection services = new ServiceCollection();
            services.AddLogging();
            services.AddAutoMapper(cfg => { }, typeof(CategoryMappingProfile).Assembly);
            ServiceProvider serviceProvider = services.BuildServiceProvider();
            _mapper = serviceProvider.GetRequiredService<IMapper>();

            _categoryRepositoryMock = new Mock<ICategoryRepository>();
            _imageServiceMock = new Mock<IImageService>();
            _categoryService = new CategoryService(
                _mapper,
                _categoryRepositoryMock.Object,
                _imageServiceMock.Object);
        }

        #region CreateCategoryAsync

        [Fact]
        public async Task CreateCategoryAsync_WhenCategoryNameExists_ThrowsConflictException()
        {
            CategoryAddRequest request = _fixture.Build<CategoryAddRequest>()
                .With(r => r.CategoryImage, CreateMockFormFile("electronics.jpg"))
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null))
                .ReturnsAsync(true);

            Func<Task> action = async () =>
            {
                await _categoryService.CreateCategoryAsync(request);
            };

            await action.Should().ThrowAsync<ConflictException>()
                .WithMessage("A category with this name already exists.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(It.IsAny<Guid>()), Times.Never);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.AddCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task CreateCategoryAsync_WhenParentCategoryNotFound_ThrowsNotFoundException()
        {
            Guid parentCategoryId = Guid.NewGuid();
            CategoryAddRequest request = _fixture.Build<CategoryAddRequest>()
                .With(r => r.ParentCategoryId, parentCategoryId)
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null))
                .ReturnsAsync(false);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryExistAsync(parentCategoryId))
                .ReturnsAsync(false);

            Func<Task> action = async () =>
            {
                await _categoryService.CreateCategoryAsync(request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Parent category does not exist.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(parentCategoryId), Times.Once);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.AddCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task CreateCategoryAsync_WithValidParentCategoryRequest_AddCategory()
        {
            IFormFile imageFile = CreateMockFormFile("home living.jpg");
            CategoryAddRequest request = new CategoryAddRequest
            {
                CategoryName = "Home Living",
                Description = "Furniture and decor essentials",
                IsActive = true,
                ParentCategoryId = null,
                CategoryImage = imageFile
            };

            string uploadedBlobName = "home-living-uploaded.jpg";
            string expectedImageUrl = $"{CategoryImagesBaseUrl}{uploadedBlobName}";

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null))
                .ReturnsAsync(false);

            _imageServiceMock
                .Setup(img => img.UploadImageAsync(
                    It.IsAny<Stream>(),
                    It.Is<string>(fileName => fileName.StartsWith("home-living-") && fileName.EndsWith(".jpg")),
                    BlobContainers.CategoryImages))
                .ReturnsAsync(uploadedBlobName);

            _categoryRepositoryMock
                .Setup(repo => repo.AddCategoryAsync(It.IsAny<Category>()))
                .ReturnsAsync((Category c) => c);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, uploadedBlobName))
                .Returns(expectedImageUrl);

            CategoryResponse categoryResponseActual = await _categoryService.CreateCategoryAsync(request);

            categoryResponseActual.Should().NotBeNull();
            categoryResponseActual.CategoryName.Should().Be(request.CategoryName);
            categoryResponseActual.Description.Should().Be(request.Description);
            categoryResponseActual.IsActive.Should().BeTrue();
            categoryResponseActual.ParentCategoryId.Should().BeNull();
            categoryResponseActual.CategoryImagePath.Should().Be(expectedImageUrl);

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(It.IsAny<Guid>()), Times.Never);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), BlobContainers.CategoryImages), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.AddCategoryAsync(It.Is<Category>(c =>
                c.Name == request.CategoryName &&
                c.CategoryImagePath == uploadedBlobName)), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, uploadedBlobName), Times.Once);
        }

        [Fact]
        public async Task CreateCategoryAsync_WithValidSubcategory_AddsCategory()
        {
            Guid parentCategoryId = Guid.NewGuid();
            CategoryAddRequest request = new CategoryAddRequest
            {
                CategoryName = "Mobiles",
                Description = "Smartphones and mobile accessories",
                IsActive = true,
                ParentCategoryId = parentCategoryId,
                CategoryImage = null
            };

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null))
                .ReturnsAsync(false);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryExistAsync(parentCategoryId))
                .ReturnsAsync(true);

            _categoryRepositoryMock
                .Setup(repo => repo.AddCategoryAsync(It.IsAny<Category>()))
                .ReturnsAsync((Category c) => c);

            CategoryResponse categoryResponseActual = await _categoryService.CreateCategoryAsync(request);

            categoryResponseActual.Should().NotBeNull();
            categoryResponseActual.CategoryName.Should().Be(request.CategoryName);
            categoryResponseActual.Description.Should().Be(request.Description);
            categoryResponseActual.IsActive.Should().BeTrue();
            categoryResponseActual.ParentCategoryId.Should().Be(parentCategoryId);
            categoryResponseActual.CategoryImagePath.Should().BeNullOrEmpty();

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(request.CategoryName, null), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(parentCategoryId), Times.Once);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.AddCategoryAsync(It.Is<Category>(c =>
                c.Name == request.CategoryName &&
                c.ParentCategoryId == parentCategoryId &&
                c.CategoryImagePath == null)), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region GetCategoriesAsync

        [Fact]
        public async Task GetCategoriesAsync_WhenCategoriesExist_ReturnsCategoriesList()
        {
            Category firstCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            Category secondCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            string firstBlobName = firstCategory.CategoryImagePath!;
            string secondBlobName = secondCategory.CategoryImagePath!;
            string firstImageUrl = $"{CategoryImagesBaseUrl}{firstBlobName}";
            string secondImageUrl = $"{CategoryImagesBaseUrl}{secondBlobName}";

            List<CategoryResponse> repoCategories = new List<CategoryResponse>
            {
                CreateExpectedCategoryResponse(firstCategory, firstBlobName),
                CreateExpectedCategoryResponse(secondCategory, secondBlobName)
            };

            List<CategoryResponse> expectedCategories = new List<CategoryResponse>
            {
                CreateExpectedCategoryResponse(firstCategory, firstImageUrl),
                CreateExpectedCategoryResponse(secondCategory, secondImageUrl)
            };

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoriesAsync())
                .ReturnsAsync(repoCategories);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, firstBlobName))
                .Returns(firstImageUrl);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, secondBlobName))
                .Returns(secondImageUrl);

            List<CategoryResponse> actualCategories = await _categoryService.GetCategoriesAsync();

            actualCategories.Should().NotBeNull();
            actualCategories.Should().BeEquivalentTo(expectedCategories);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoriesAsync(), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, firstBlobName), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, secondBlobName), Times.Once);
        }

        [Fact]
        public async Task GetCategoriesAsync_WhenNoCategoriesExist_ReturnsEmptyList()
        {
            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoriesAsync())
                .ReturnsAsync(new List<CategoryResponse>());

            List<CategoryResponse> actualCategories = await _categoryService.GetCategoriesAsync();

            actualCategories.Should().NotBeNull().And.BeEmpty();

            _categoryRepositoryMock.Verify(repo => repo.GetCategoriesAsync(), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region GetCategoriesAdminAsync

        [Fact]
        public async Task GetCategoriesAdminAsync_WhenCategoriesExist_ReturnsCategoriesList()
        {
            string search = "elec";

            Category firstCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            Category secondCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.CategoryImagePath, string.Empty)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            string firstBlobName = firstCategory.CategoryImagePath!;
            string firstImageUrl = $"{CategoryImagesBaseUrl}{firstBlobName}";

            List<CategoryResponse> repoCategories = new List<CategoryResponse>
            {
                CreateExpectedCategoryResponse(firstCategory, firstBlobName, productCount: 7),
                CreateExpectedCategoryResponse(secondCategory, string.Empty, productCount: 3)
            };

            List<CategoryResponse> expectedCategories = new List<CategoryResponse>
            {
                CreateExpectedCategoryResponse(firstCategory, firstImageUrl, productCount: 7),
                CreateExpectedCategoryResponse(secondCategory, string.Empty, productCount: 3)
            };

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoriesAdminAsync(search))
                .ReturnsAsync(repoCategories);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, firstBlobName))
                .Returns(firstImageUrl);

            List<CategoryResponse> actualCategories = await _categoryService.GetCategoriesAdminAsync(search);

            actualCategories.Should().NotBeNull();
            actualCategories.Should().BeEquivalentTo(expectedCategories);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoriesAdminAsync(search), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, firstBlobName), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Once);
        }

        [Fact]
        public async Task GetCategoriesAdminAsync_WhenNoCategoriesMatch_ReturnsEmptyList()
        {
            string search = "TestCategory";

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoriesAdminAsync(search))
                .ReturnsAsync(new List<CategoryResponse>());

            List<CategoryResponse> actualCategories = await _categoryService.GetCategoriesAdminAsync(search);

            actualCategories.Should().NotBeNull().And.BeEmpty();

            _categoryRepositoryMock.Verify(repo => repo.GetCategoriesAdminAsync(search), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        #endregion

        #region GetCategoryByIdAsync

        [Fact]
        public async Task GetCategoryByIdAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid categoryId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _categoryService.GetCategoryByIdAsync(categoryId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category Id cannot be empty.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetCategoryByIdAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            Guid categoryId = Guid.NewGuid();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAsync(categoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _categoryService.GetCategoryByIdAsync(categoryId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAsync(categoryId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetCategoryByIdAsync_WithValidId_ReturnsCategoryResponse()
        {
            Category category = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            string expectedImageUrl = $"{CategoryImagesBaseUrl}{category.CategoryImagePath}";
            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(category, expectedImageUrl);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAsync(category.Id))
                .ReturnsAsync(category);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.GetCategoryByIdAsync(category.Id);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAsync(category.Id), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!), Times.Once);
        }

        #endregion

        #region GetCategoryByIdAdminAsync

        [Fact]
        public async Task GetCategoryByIdAdminAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid categoryId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _categoryService.GetCategoryByIdAdminAsync(categoryId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category Id cannot be empty.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task GetCategoryByIdAdminAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            Guid categoryId = Guid.NewGuid();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(categoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _categoryService.GetCategoryByIdAdminAsync(categoryId);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(categoryId), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task GetCategoryByIdAdminAsync_WithValidId_ReturnsCategoryResponse()
        {
            Guid parentId = Guid.NewGuid();

            Category subCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, parentId)
                .With(c => c.CategoryImagePath, (string?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            Category category = _fixture.Build<Category>()
                .With(c => c.Id, parentId)
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category> { subCategory })
                .Create();

            string expectedImageUrl = $"{CategoryImagesBaseUrl}{category.CategoryImagePath}";
            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(category, expectedImageUrl);

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(category.Id))
                .ReturnsAsync(category);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.GetCategoryByIdAdminAsync(category.Id);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(category.Id), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!), Times.Once);
        }

        #endregion

        #region IsCategoryExistAsync

        [Fact]
        public async Task IsCategoryExistAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid categoryId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _categoryService.IsCategoryExistAsync(categoryId);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category Id cannot be empty.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task IsCategoryExistAsync_WhenCategoryExists_ReturnsTrue()
        {
            Guid categoryId = Guid.NewGuid();

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryExistAsync(categoryId))
                .ReturnsAsync(true);

            bool result = await _categoryService.IsCategoryExistAsync(categoryId);

            result.Should().BeTrue();
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(categoryId), Times.Once);
        }

        [Fact]
        public async Task IsCategoryExistAsync_WhenCategoryDoesNotExist_ReturnsFalse()
        {
            Guid categoryId = Guid.NewGuid();

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryExistAsync(categoryId))
                .ReturnsAsync(false);

            bool result = await _categoryService.IsCategoryExistAsync(categoryId);

            result.Should().BeFalse();
            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(categoryId), Times.Once);
        }

        #endregion

        #region UpdateCategoryAsync

        [Fact]
        public async Task UpdateCategoryAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid categoryId = Guid.Empty;
            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(categoryId, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category Id cannot be empty.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryDetailsByIdAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            Guid categoryId = Guid.NewGuid();
            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(categoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(categoryId, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(It.IsAny<string>(), It.IsAny<Guid?>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WhenCategoryNameExists_ThrowsConflictException()
        {
            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(true);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);
            };

            await action.Should().ThrowAsync<ConflictException>()
                .WithMessage("A category with this name already exists.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WhenParentIsSelf_ThrowsBusinessValidationException()
        {
            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.ParentCategoryId, existingCategory.Id)
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(false);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("A category cannot be its own parent.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(It.IsAny<Guid>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WhenParentCategoryNotFound_ThrowsNotFoundException()
        {
            Guid missingParentId = Guid.NewGuid();
            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.ParentCategoryId, missingParentId)
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(false);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryExistAsync(missingParentId))
                .ReturnsAsync(false);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Parent category does not exist.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(missingParentId), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WhenParentCategoryHasNoImage_ThrowsBusinessValidationException()
        {
            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.ParentCategoryId, Guid.NewGuid())
                .With(c => c.CategoryImagePath, (string?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = _fixture.Build<CategoryUpdateRequest>()
                .With(r => r.ParentCategoryId, (Guid?)null)
                .With(r => r.CategoryImage, (IFormFile?)null)
                .Create();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(false);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category image is required for parent categories.");

            _categoryRepositoryMock.Verify(repo => repo.IsCategoryExistAsync(It.IsAny<Guid>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WithoutNewImage_UpdatesCategoryWithoutReplacingImage()
        {
            string existingBlobName = "existing-category.jpg";
            string expectedImageUrl = $"{CategoryImagesBaseUrl}{existingBlobName}";

            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.CategoryImagePath, existingBlobName)
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = new CategoryUpdateRequest
            {
                CategoryName = "Updated Electronics",
                Description = "Updated electronic devices and accessories",
                ParentCategoryId = null,
                CategoryImage = null
            };

            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(existingCategory, expectedImageUrl);
            expectedResponse.CategoryName = request.CategoryName;
            expectedResponse.Description = request.Description;
            expectedResponse.ParentCategoryId = request.ParentCategoryId;

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(false);

            _categoryRepositoryMock
                .Setup(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()))
                .ReturnsAsync((Category c) => c);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, existingBlobName))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _imageServiceMock.Verify(img => img.ReplaceImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, existingBlobName), Times.Once);
        }

        [Fact]
        public async Task UpdateCategoryAsync_WithNewImageAndExistingImage_ReplacesImageAndUpdatesCategory()
        {
            string oldBlobName = "old-category.jpg";
            string newBlobName = "new-category-uploaded.jpg";
            string expectedImageUrl = $"{CategoryImagesBaseUrl}{newBlobName}";

            Category existingCategory = _fixture.Build<Category>()
                .With(c => c.CategoryImagePath, oldBlobName)
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            CategoryUpdateRequest request = new CategoryUpdateRequest
            {
                CategoryName = "Updated Home Living",
                Description = "Updated home furniture and decor",
                ParentCategoryId = null,
                CategoryImage = CreateMockFormFile("new category.jpg")
            };

            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(existingCategory, expectedImageUrl);
            expectedResponse.CategoryName = request.CategoryName;
            expectedResponse.Description = request.Description;
            expectedResponse.ParentCategoryId = request.ParentCategoryId;

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryDetailsByIdAsync(existingCategory.Id))
                .ReturnsAsync(existingCategory);

            _categoryRepositoryMock
                .Setup(repo => repo.IsCategoryNameExistAsync(request.CategoryName, existingCategory.Id))
                .ReturnsAsync(false);

            _imageServiceMock
                .Setup(img => img.ReplaceImageAsync(
                    It.IsAny<Stream>(),
                    It.Is<string>(fileName => fileName.StartsWith("new-category-") && fileName.EndsWith(".jpg")),
                    oldBlobName,
                    BlobContainers.CategoryImages))
                .ReturnsAsync(newBlobName);

            _categoryRepositoryMock
                .Setup(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()))
                .ReturnsAsync((Category c) => c);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, newBlobName))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.UpdateCategoryAsync(existingCategory.Id, request);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _imageServiceMock.Verify(img => img.ReplaceImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), oldBlobName, BlobContainers.CategoryImages), Times.Once);
            _imageServiceMock.Verify(img => img.UploadImageAsync(It.IsAny<Stream>(), It.IsAny<string>(), It.IsAny<string>()), Times.Never);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryAsync(It.IsAny<Category>()), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, newBlobName), Times.Once);
        }

        #endregion

        #region UpdateCategoryStatusAsync

        [Fact]
        public async Task UpdateCategoryStatusAsync_WithEmptyGuid_ThrowsBusinessValidationException()
        {
            Guid categoryId = Guid.Empty;

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryStatusAsync(categoryId, true);
            };

            await action.Should().ThrowAsync<BusinessValidationException>()
                .WithMessage("Category Id cannot be empty.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(It.IsAny<Guid>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryStatusAsync_WhenCategoryNotFound_ThrowsNotFoundException()
        {
            Guid categoryId = Guid.NewGuid();

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(categoryId))
                .ReturnsAsync((Category?)null);

            Func<Task> action = async () =>
            {
                await _categoryService.UpdateCategoryStatusAsync(categoryId, true);
            };

            await action.Should().ThrowAsync<NotFoundException>()
                .WithMessage("Category not found.");

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(categoryId), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryStatusAsync(It.IsAny<Guid>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task UpdateCategoryStatusAsync_WhenActivatingCategory_ActivatesCategory()
        {
            Category category = _fixture.Build<Category>()
                .With(c => c.IsActive, false)
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            string expectedImageUrl = $"{CategoryImagesBaseUrl}{category.CategoryImagePath}";
            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(category, expectedImageUrl);
            expectedResponse.IsActive = true;

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(category.Id))
                .ReturnsAsync(category);

            _categoryRepositoryMock
                .Setup(repo => repo.UpdateCategoryStatusAsync(category.Id, true))
                .ReturnsAsync(true);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.UpdateCategoryStatusAsync(category.Id, true);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(category.Id), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryStatusAsync(category.Id, true), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!), Times.Once);
        }

        [Fact]
        public async Task UpdateCategoryStatusAsync_WhenDeactivatingCategory_DeactivatesCategory()
        {
            Category category = _fixture.Build<Category>()
                .With(c => c.IsActive, true)
                .With(c => c.ParentCategoryId, (Guid?)null)
                .With(c => c.ParentCategory, (Category?)null)
                .With(c => c.SubCategories, new List<Category>())
                .Create();

            string expectedImageUrl = $"{CategoryImagesBaseUrl}{category.CategoryImagePath}";
            CategoryResponse expectedResponse = CreateExpectedCategoryResponse(category, expectedImageUrl);
            expectedResponse.IsActive = false;

            _categoryRepositoryMock
                .Setup(repo => repo.GetCategoryByIdAdminAsync(category.Id))
                .ReturnsAsync(category);

            _categoryRepositoryMock
                .Setup(repo => repo.UpdateCategoryStatusAsync(category.Id, false))
                .ReturnsAsync(true);

            _imageServiceMock
                .Setup(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!))
                .Returns(expectedImageUrl);

            CategoryResponse actualResponse = await _categoryService.UpdateCategoryStatusAsync(category.Id, false);

            actualResponse.Should().NotBeNull();
            actualResponse.Should().BeEquivalentTo(expectedResponse);

            _categoryRepositoryMock.Verify(repo => repo.GetCategoryByIdAdminAsync(category.Id), Times.Once);
            _categoryRepositoryMock.Verify(repo => repo.UpdateCategoryStatusAsync(category.Id, false), Times.Once);
            _imageServiceMock.Verify(img => img.GetImageUrl(BlobContainers.CategoryImages, category.CategoryImagePath!), Times.Once);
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

        private static CategoryResponse CreateExpectedCategoryResponse(
            Category category,
            string? expectedImageUrl,
            int? productCount = null)
        {
            return new CategoryResponse
            {
                CategoryId = category.Id,
                CategoryName = category.Name,
                Description = category.Description,
                CategoryImagePath = expectedImageUrl!,
                IsActive = category.IsActive,
                ParentCategoryId = category.ParentCategoryId,
                DisplayOrder = category.DisplayOrder,
                ProductCount = productCount,
                SubCategories = category.SubCategories
                    .Select(sub => CreateExpectedCategoryResponse(sub, sub.CategoryImagePath))
                    .ToList()
            };
        }

        #endregion
    }
}
