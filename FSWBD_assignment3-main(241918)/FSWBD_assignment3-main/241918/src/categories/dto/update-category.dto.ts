import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { TrimString } from '../../common/validation/text-transformers';

export class UpdateCategoryDto {
  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'name must not be empty' })
  @Length(3, 50, {
    message: 'name must be between 3 and 50 characters after trimming',
  })
  name?: string;

  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'description must not be empty' })
  @Length(10, 300, {
    message: 'description must be between 10 and 300 characters after trimming',
  })
  description?: string;

  @IsOptional()
  @IsBoolean({ message: 'active must be a boolean' })
  active?: boolean;
}
