import { IsEmail, IsString, Length, MinLength, Matches } from 'class-validator';
import { MESSAGES } from '../../../common/constants/messages.constant';
import { t } from '../../../common/i18n/i18n.context';

export class ResetPasswordDto {
  @IsEmail({}, { message: () => MESSAGES.VALIDATION.EMAIL_INVALID })
  email: string;

  @IsString()
  @Length(6, 6, {
    message: () =>
      t('ERRORS.OTP_LENGTH', 'Mã xác thực OTP phải gồm đúng 6 chữ số'),
  })
  otp: string;

  @IsString()
  @MinLength(8, { message: () => MESSAGES.VALIDATION.PASSWORD_MIN_LENGTH })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/, {
    message: () => MESSAGES.VALIDATION.PASSWORD_INVALID,
  })
  newPassword: string;
}
