import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Length, Matches } from 'class-validator';
import { UserType, UserTypeEnum } from '../../../types/index.js';
import { CreateUserValidationMessage } from './create-user.messages.js';

export class CreateUserDto {
  @IsNotEmpty()
  @IsEmail({}, { message: CreateUserValidationMessage.email.invalidFormat, })
  public email!: string;

  @IsOptional()
  @IsString({ message: CreateUserValidationMessage.avatarUrl.invalidFormat, })
  @Matches(/\.(jpe?g|png)$/i, {
    message: CreateUserValidationMessage.avatarUrl.invalidExtension,
  })
  public avatarUrl?: string;

  @IsNotEmpty()
  @IsString({ message: CreateUserValidationMessage.name.invalidFormat, })
  @Length(1, 15, { message: CreateUserValidationMessage.name.length, })
  public name!: string;

  @IsEnum(UserTypeEnum, { message: CreateUserValidationMessage.type.invalid, })
  public type!: UserType;

  @IsNotEmpty()
  @IsString({ message: CreateUserValidationMessage.password.invalidFormat, })
  @Length(6, 12, { message: CreateUserValidationMessage.password.length, })
  public password!: string;
}
