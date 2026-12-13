import {
  Controller,
  Post,
  Patch,
  Delete,
  Get,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { PosTerminalService } from './pos-terminal.service';
import { CreatePosTerminalDto } from './dto/create-pos-terminal.dto';
import { UpdatePosTerminalDto } from './dto/update-pos-terminal.dto';
import { LoginPosTerminalDto } from './dto/login-pos-terminal.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { UserRole, type User } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';

@Controller('pos-terminals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosTerminalController {
  constructor(private readonly posTerminalService: PosTerminalService) {}

  @Roles(UserRole.RESTAURANT, UserRole.ADMIN)
  @Post()
  create(@Body() dto: CreatePosTerminalDto, @GetUser() user: User) {
    return this.posTerminalService.create(dto, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.ADMIN)
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePosTerminalDto,
    @GetUser() user: User,
  ) {
    return this.posTerminalService.update(id, dto, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.ADMIN)
  @Delete(':id')
  delete(@Param('id', ParseIntPipe) id: number, @GetUser() user: User) {
    return this.posTerminalService.delete(id, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('restaurant/:restaurantId')
  findAllForRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @GetUser() user: User,
  ) {
    return this.posTerminalService.findAllForRestaurant(restaurantId, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Get('logs/:restaurantId')
  getLogs(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @GetUser() user: User,
  ) {
    return this.posTerminalService.getLogs(restaurantId, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Post('login')
  login(@Body() dto: LoginPosTerminalDto, @GetUser() user: User) {
    return this.posTerminalService.login(dto, user);
  }

  @Roles(UserRole.RESTAURANT, UserRole.STAFF, UserRole.ADMIN)
  @Post('logout/:id')
  logout(@Param('id', ParseIntPipe) id: number, @GetUser() user: User) {
    return this.posTerminalService.logout(id, user);
  }
}
