import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { RequestPriority, RequestStatus } from '../../common/enums';
import {
  TransformStrictInt,
  TrimString,
} from '../../common/validation/text-transformers';

export class ListRequestsQueryDto {
  @IsOptional()
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'search must not be empty' })
  search?: string;

  @IsOptional()
  @TransformStrictInt()
  @IsInt({ message: 'categoryId must be a positive integer' })
  @Min(1, { message: 'categoryId must be at least 1' })
  categoryId?: number;

  @IsOptional()
  @IsEnum(RequestStatus, {
    message:
      'status must be one of OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED, CANCELLED',
  })
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(RequestPriority, {
    message: 'priority must be one of LOW, MEDIUM, HIGH',
  })
  priority?: RequestPriority;

  @IsOptional()
  @TransformStrictInt()
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page?: number;

  @IsOptional()
  @TransformStrictInt()
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(50, { message: 'limit must not exceed 50' })
  limit?: number;
}
