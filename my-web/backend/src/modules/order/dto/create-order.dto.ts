import {
  IsNumber,
  IsInt,
  Min,
  IsUUID,
  IsIn,
  IsOptional,
  IsString,
  IsArray,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

class CreateOrderItemDto {
  @IsNumber()
  foodId: number;

  @IsInt()
  @Min(1)
  quantity: number;

  @IsNumber()
  price: number;
}

export class CreateOrderDto {
  @IsNumber()
  restaurantId: number;

  @IsNumber()
  @IsOptional()
  tableId?: number;

  @IsNumber()
  @IsOptional()
  posTerminalId?: number;

  @IsString()
  @IsOptional()
  voucherCode?: string;

  @IsNumber()
  subtotal: number;

  @IsNumber()
  discount: number;

  @IsNumber()
  total: number;

  @IsString()
  @IsOptional()
  @IsIn(['CASH', 'TRANSFER'])
  paymentMethod?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export class PaymentLinkDto extends CreateOrderDto {
  @IsUUID()
  requestId: string;
}
