import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { OrderService } from './order.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { UserRole, type User } from '@prisma/client';
import { PaymentService } from './payment.service';
import { PaymentLinkDto } from './dto/create-order.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrderController {
  constructor(
    private readonly orderService: OrderService,
    private readonly payments: PaymentService,
  ) {}

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Post()
  create(@Body() dto: CreateOrderDto, @GetUser() user: User) {
    return this.orderService.createOrder(dto, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('restaurant/:restaurantId')
  getByRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @GetUser() user: User,
  ) {
    return this.orderService.getOrdersByRestaurant(restaurantId, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Post('payment-link')
  createPaymentLink(@Body() dto: PaymentLinkDto, @GetUser() user: User) {
    return this.payments.start(dto, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('payment-request/:requestId')
  resumePayment(@Param('requestId') requestId: string, @GetUser() user: User) {
    return this.payments.resume(requestId, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('payment-link/:orderCode')
  getPaymentLinkInfo(
    @Param('orderCode', ParseIntPipe) code: number,
    @GetUser() user: User,
  ) {
    return this.payments.check(code, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Post('payment-link/:orderCode/cancel')
  cancel(
    @Param('orderCode', ParseIntPipe) code: number,
    @GetUser() user: User,
  ) {
    return this.payments.check(code, user, true);
  }
}
