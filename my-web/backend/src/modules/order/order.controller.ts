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
import { PayosService } from './payos.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrderController {
  constructor(
    private readonly orderService: OrderService,
    private readonly payosService: PayosService,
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
  createPaymentLink(
    @Body('amount') amount: number,
    @Body('description') description: string,
  ) {
    // PayOS requires orderCode to be a 32-bit signed integer (max 2,147,483,647)
    // Date.now() is 13 digits and will overflow on PayOS, causing mismatch.
    const orderCode = Math.floor(Date.now() % 2147483647);
    return this.payosService.createPaymentLink(orderCode, amount, description);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('payment-link/:orderCode')
  getPaymentLinkInfo(@Param('orderCode', ParseIntPipe) orderCode: number) {
    return this.payosService.getPaymentLinkInformation(orderCode);
  }
}
