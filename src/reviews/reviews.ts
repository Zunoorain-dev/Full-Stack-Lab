// Reviews feature: DTO + service + controller + module in one file (small feature).

import { Body, ConflictException, Controller, Get, Injectable, Module, Param, Post } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { CurrentUser, User } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PositiveIntPipe } from '../common/pipes/id.pipes';
import { STAGES, trace } from '../common/request-context';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';
import { StoreService } from '../store/store.service';

export class CreateReviewDto {
  @IsInt() @Min(1) @Max(5)
  rating: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString() @Length(5, 300)
  comment: string;
}

@Injectable()
export class ReviewsService {
  constructor(private readonly store: StoreService, private readonly products: ProductsService) {}

  forProduct(productId: number) {
    this.products.findOne(productId); // 404 if the product does not exist
    const reviews = this.store.reviews.filter((r) => r.productId === productId).sort((a, b) => b.id - a.id);
    const breakdown = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));
    return { count: reviews.length, breakdown, reviews };
  }

  add(productId: number, customerId: string, dto: CreateReviewDto) {
    this.products.findOne(productId);
    if (this.store.reviews.some((r) => r.productId === productId && r.customerId === customerId)) {
      throw new ConflictException('You have already reviewed this product');
    }
    const bought = this.store.orders.some(
      (o) => o.customerId === customerId && o.status !== 'cancelled' && o.items.some((i) => i.productId === productId)
    );
    return { ...this.store.addReview({ productId, customerId, ...dto }), verifiedBuyer: bought };
  }
}

@Controller('products/:productId/reviews')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@Param('productId', PositiveIntPipe) productId: number) {
    trace(STAGES.controller, `ReviewsController.list(${productId})`);
    return this.reviews.forProduct(productId);
  }

  @Post()
  @Roles('customer')
  add(@Param('productId', PositiveIntPipe) productId: number, @User() user: CurrentUser, @Body() dto: CreateReviewDto) {
    trace(STAGES.controller, `ReviewsController.add(${productId}) by ${user.id}`);
    return this.reviews.add(productId, user.id, dto);
  }
}

@Module({
  imports: [ProductsModule],
  controllers: [ReviewsController],
  providers: [ReviewsService]
})
export class ReviewsModule {}
