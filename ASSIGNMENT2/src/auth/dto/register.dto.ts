import { IsEmail, IsNotEmpty, IsString, Length, Matches } from 'class-validator';
import {
  NormalizeEmail,
  TrimString,
} from '../../common/validation/text-transformers';

export class RegisterDto {
  @TrimString()
  @IsString()
  @IsNotEmpty({ message: 'fullName must not be empty' })
  @Length(3, 80, {
    message: 'fullName must be between 3 and 80 characters after trimming',
  })
  fullName!: string;

  @NormalizeEmail()
  @IsEmail({}, { message: 'email must be a valid email address' })
  email!: string;

  @IsString()
  @Length(8, 72, { message: 'password must be between 8 and 72 characters' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one digit',
  })
  password!: string;
}
