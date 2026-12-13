import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { ShowcaseService } from './showcase.service';
import { UpdateShowcaseDto } from './dto/update-showcase.dto';

@Controller('showcase')
export class ShowcaseController {
  constructor(private readonly showcaseService: ShowcaseService) {}

  @Get()
  getSlides() {
    return this.showcaseService.getSlides();
  }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  saveSlides(@Body() dto: UpdateShowcaseDto) {
    return this.showcaseService.saveSlides(dto.slides);
  }
}
