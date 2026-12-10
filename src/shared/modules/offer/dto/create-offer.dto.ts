import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, IsUrl, Length, Max, Min, ValidateNested } from 'class-validator';
import { City, HousingType, Goods, HousingTypeEnum, GoodsEnum, CityEnum } from '../../../types/index.js';
import { OfferValidationMessage } from './offer.messages.js';
import { Type } from 'class-transformer';
import { LocationDto } from '../../location/index.js';

export class CreateOfferDto {
  @IsNotEmpty()
  @IsString({ message: OfferValidationMessage.title.invalidFormat, })
  @Length(10, 100, { message: OfferValidationMessage.title.length, })
  public title!: string;

  @IsNotEmpty()
  @IsString({ message: OfferValidationMessage.description.invalidFormat, })
  @Length(20, 1024, { message: OfferValidationMessage.description.length, })
  public description!: string;

  @IsOptional()
  @IsDateString()
  public date?: string;

  @IsEnum(CityEnum, { message: OfferValidationMessage.city.invalid, })
  public city!: City;

  @IsUrl({}, { message: OfferValidationMessage.previewUrl.invalidFormat, })
  public previewUrl!: string;

  @IsArray({ message: OfferValidationMessage.imagesUrl.invalidFormat, })
  @ArrayMinSize(6, { message: OfferValidationMessage.imagesUrl.count, })
  @ArrayMaxSize(6, { message: OfferValidationMessage.imagesUrl.count, })
  @IsUrl({}, { each: true, message: OfferValidationMessage.imagesUrl.invalidFormat, })
  public imagesUrl!: string[];

  @IsBoolean({ message: OfferValidationMessage.isPremium.invalidFormat, })
  public isPremium!: boolean;

  @IsEnum(HousingTypeEnum, { message: OfferValidationMessage.housingType.invalid, })
  public housingType!: HousingType;

  @IsInt({ message: OfferValidationMessage.roomCount.invalidFormat, })
  @Min(1, { message: OfferValidationMessage.roomCount.range, })
  @Max(8, { message: OfferValidationMessage.roomCount.range, })
  public roomCount!: number;

  @IsInt({ message: OfferValidationMessage.maxAdults.invalidFormat, })
  @Min(1, { message: OfferValidationMessage.maxAdults.range, })
  @Max(10, { message: OfferValidationMessage.maxAdults.range, })
  public maxAdults!: number;

  @IsInt({ message: OfferValidationMessage.price.invalidFormat, })
  @Min(100, { message: OfferValidationMessage.price.range, })
  @Max(100000, { message: OfferValidationMessage.price.range, })
  public price!: number;

  @IsArray({ message: OfferValidationMessage.goods.invalidFormat, })
  @ArrayMinSize(1, { message: OfferValidationMessage.goods.count, })
  @ArrayUnique({ message: OfferValidationMessage.goods.unique, })
  @IsEnum(GoodsEnum, { each: true, message: OfferValidationMessage.goods.invalidFormat, })
  public goods!: Goods[];

  @IsMongoId({ message: OfferValidationMessage.author.invalidId, })
  public author!: string;

  @ValidateNested({ message: OfferValidationMessage.location.invalid, })
  @Type(() => LocationDto)
  public location!: LocationDto;
}
