import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { PositiveIntPipe } from '../common/pipes/id.pipes';
import { STAGES, trace } from '../common/request-context';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from './dto/product.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  // GET /api/products?q=multan&category=Textiles&minPrice=1000&maxPrice=5000&inStock=true&sort=-price&page=1&limit=6
  @Get()
  findAll(@Query() query: ProductQueryDto) {
    trace(STAGES.controller, 'ProductsController.findAll');
    return this.products.findAll(query);
  }

  @Get('categories')
  categories() {
    trace(STAGES.controller, 'ProductsController.categories');
    return this.products.categories();
  }

  @Get(':id')
  findOne(@Param('id', PositiveIntPipe) id: number) {
    trace(STAGES.controller, `ProductsController.findOne(${id})`);
    return this.products.details(id);
  }

  // middleware -> RolesGuard (admin?) -> interceptor -> pipe (CreateProductDto) -> here
  @Post()
  @Roles('admin')
  create(@Body() dto: CreateProductDto) {
    trace(STAGES.controller, `ProductsController.create("${dto.name}")`);
    return this.products.create(dto);
  }

  @Patch(':id')
  @Roles('admin')
  update(@Param('id', PositiveIntPipe) id: number, @Body() dto: UpdateProductDto) {
    trace(STAGES.controller, `ProductsController.update(${id})`);
    return this.products.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(200)
  remove(@Param('id', PositiveIntPipe) id: number) {
    trace(STAGES.controller, `ProductsController.remove(${id})`);
    return this.products.remove(id);
  }
}
