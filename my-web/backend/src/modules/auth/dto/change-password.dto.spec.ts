import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ChangePasswordDto } from './change-password.dto';

const invalidFields = (oldPassword: string, newPassword: string) =>
  validateSync(
    plainToInstance(ChangePasswordDto, { oldPassword, newPassword }),
  ).map((e) => e.property);

describe('ChangePasswordDto', () => {
  it('không giới hạn độ dài mật khẩu cũ (tài khoản tạo sẵn có mật khẩu 6 ký tự)', () => {
    expect(invalidFields('123456', 'abc12345')).toEqual([]);
  });

  it('mật khẩu mới được có ký tự đặc biệt', () => {
    expect(invalidFields('123456', 'Khach@2026')).toEqual([]);
    expect(invalidFields('123456', 'matkhau!9')).toEqual([]);
  });

  it('mật khẩu mới vẫn phải đủ 8 ký tự, có chữ và số, không có dấu cách', () => {
    expect(invalidFields('123456', 'abc123')).toEqual(['newPassword']);
    expect(invalidFields('123456', 'abcdefgh')).toEqual(['newPassword']);
    expect(invalidFields('123456', '12345678')).toEqual(['newPassword']);
    expect(invalidFields('123456', 'abc 12345')).toEqual(['newPassword']);
  });
});
