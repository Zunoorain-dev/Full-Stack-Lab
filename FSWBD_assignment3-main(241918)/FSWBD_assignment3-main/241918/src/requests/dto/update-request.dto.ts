import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { RequestPriority } from '../../common/enums';
import { TrimString } from '../../common/validation/text-transformers';

export class UpdateRequestDto {
  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'title must not be empty' })
  @Length(5, 100, {
    message: 'title must be between 5 and 100 characters after trimming',
  })
  title?: string;

  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'description must not be empty' })
  @Length(20, 1000, {
    message: 'description must be between 20 and 1000 characters after trimming',
  })
  description?: string;

  @IsOptional()
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1, { message: 'categoryId must be a positive integer' })
  categoryId?: number;

  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'building must not be empty' })
  @Length(2, 80, {
    message: 'building must be between 2 and 80 characters after trimming',
  })
  building?: string;

  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'room must not be empty' })
  @Length(1, 30, {
    message: 'room must be between 1 and 30 characters after trimming',
  })
  room?: string;

  @IsOptional()
  @IsEnum(RequestPriority, {
    message: 'priority must be one of LOW, MEDIUM, HIGH',
  })
  priority?: RequestPriority;
}
