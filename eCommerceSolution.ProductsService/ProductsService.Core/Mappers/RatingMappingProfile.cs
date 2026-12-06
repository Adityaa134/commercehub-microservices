using AutoMapper;
using ProductsService.Core.Domain.Entities;
using ProductsService.Core.DTO;

namespace ProductsService.Core.Mappers
{
    public class RatingMappingProfile : Profile
    {
        public RatingMappingProfile()
        {
            CreateMap<Rating, RatingResponse>()
                .ForMember(dest => dest.IsVerifiedPurchase, opt => opt.MapFrom(_ => true));

            CreateMap<RatingAddRequest, Rating>();
        }
    }
}
