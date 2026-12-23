import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { TrimString } from '../../common/validation/text-transformers';

export class CreateFeedbackDto {
  @IsInt({ message: 'rating must be an integer' })
  @Min(1, { message: 'rating must be between 1 and 5' })
  @Max(5, { message: 'rating must be between 1 and 5' })
  rating!: number;

  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'comment must not be whitespace-only' })
  @Length(1, 500, {
    message: 'comment must not exceed 500 characters after trimming',
  })
  comment?: string;
}
