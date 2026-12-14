import { IsNotEmpty, IsString, Length } from 'class-validator';
import { TrimString } from '../../common/validation/text-transformers';

export class ReopenRequestDto {
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'reason must not be empty' })
  @Length(10, 500, {
    message: 'reason must be between 10 and 500 characters after trimming',
  })
  reason!: string;
}
