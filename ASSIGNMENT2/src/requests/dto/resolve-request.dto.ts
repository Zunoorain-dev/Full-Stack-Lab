import { IsNotEmpty, IsString, Length } from 'class-validator';
import { TrimString } from '../../common/validation/text-transformers';

export class ResolveRequestDto {
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'resolutionNote must not be empty' })
  @Length(20, 1000, {
    message:
      'resolutionNote must be between 20 and 1000 characters after trimming',
  })
  resolutionNote!: string;
}
