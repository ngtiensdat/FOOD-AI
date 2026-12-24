import { IsEmail, IsString, Length } from 'class-validator';
import { MESSAGES } from '../../../common/constants/messages.constant';
import { t } from '../../../common/i18n/i18n.context';

export class VerifyEmailDto {
  @IsEmail({}, { message: () => MESSAGES.VALIDATION.EMAIL_INVALID })
  email: string;

  @IsString()
  @Length(6, 6, {
    message: () =>
      t('ERRORS.OTP_LENGTH', 'Mã xác thực OTP phải gồm đúng 6 chữ số'),
  })
  otp: string;
}
