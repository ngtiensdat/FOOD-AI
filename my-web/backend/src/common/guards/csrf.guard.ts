import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import * as crypto from 'crypto';
import { t } from '../i18n/i18n.context';

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') {
      return true;
    }
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    // 1. Lấy hoặc sinh mới CSRF Token lưu trong Cookie XSRF-TOKEN (httpOnly: false để JS đọc được)
    const isProd = process.env.NODE_ENV === 'production';
    let csrfToken = request.cookies['XSRF-TOKEN'];
    if (!csrfToken) {
      csrfToken = crypto.randomBytes(32).toString('hex');
      response.cookie('XSRF-TOKEN', csrfToken, {
        path: '/',
        httpOnly: false, // Để client đọc được và Axios/Fetch tự động lấy
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
      });
    }

    // 2. Cho phép các phương thức an toàn GET, HEAD, OPTIONS
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(request.method)) {
      return true;
    }

    // Ngoại lệ cho route refresh token (được bảo vệ bởi HttpOnly JWT Refresh Token)
    if (
      request.path === '/auth/refresh' ||
      request.url.includes('/auth/refresh')
    ) {
      return true;
    }

    // 3. Với các request POST, PUT, PATCH, DELETE -> So khớp token giữa header và cookie
    const clientHeaderToken =
      request.headers['x-xsrf-token'] || request.headers['x-csrf-token'];

    if (!clientHeaderToken || !csrfToken || clientHeaderToken !== csrfToken) {
      throw new ForbiddenException(
        t(
          'ERRORS.CSRF_INVALID',
          'Yêu cầu bị từ chối do thiếu hoặc sai CSRF token',
        ),
      );
    }

    return true;
  }
}
