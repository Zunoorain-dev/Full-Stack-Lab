import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export const CATEGORIES = ['Pottery', 'Textiles', 'Footwear', 'Home Decor', 'Jewellery'] as const;

/** Body of POST /api/products */
export class CreateProductDto {
  @trim() @IsString() @Length(3, 80)
  name: string;

  @IsIn(CATEGORIES, { message: `category must be one of: ${CATEGORIES.join(', ')}` })
  category: string;

  @trim() @IsString() @IsNotEmpty() @Length(2, 60)
  origin: string;

  @IsOptional() @trim() @IsString() @Length(0, 400)
  description?: string;

  @IsInt() @Min(100, { message: 'price must be at least Rs 100' }) @Max(500000)
  price: number;

  @IsInt() @Min(0) @Max(10000)
  stock: number;

  @IsOptional() @IsString() @Matches(/^images\/[\w-]+\.(svg|png|jpe?g|webp)$/, { message: 'image must look like images/name.svg' })
  image?: string;
}

/** Body of PATCH /api/products/:id - same rules, every field optional */
export class UpdateProductDto extends PartialType(CreateProductDto) {}

/** Query string of GET /api/products - strings from the URL are converted with @Type */
export class ProductQueryDto {
  @IsOptional() @trim() @IsString() @Length(1, 50)
  q?: string;

  @IsOptional() @IsIn(CATEGORIES)
  category?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  minPrice?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  maxPrice?: number;

  @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean()
  inStock?: boolean;

  @IsOptional() @IsIn(['newest', 'price', '-price', 'name', 'rating'])
  sort?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number = 1;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50)
  limit?: number = 6;
}
