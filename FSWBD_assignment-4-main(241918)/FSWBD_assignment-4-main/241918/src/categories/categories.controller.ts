import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Controller('categories')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  listActive() {
    return this.categoriesService.listActive();
  }

  @Get('all')
  @Roles(Role.DISPATCHER)
  listAll() {
    return this.categoriesService.listAll();
  }

  @Post()
  @Roles(Role.DISPATCHER)
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  @Patch(':id')
  @Roles(Role.DISPATCHER)
  @HttpCode(HttpStatus.OK)
  update(
    @Param('id', PositiveIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }
}
