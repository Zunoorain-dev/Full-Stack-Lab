// Cart feature: every customer (x-customer-id) has their own cart.
// Rules from the Lab 3 store: max 10 of one item, delivery Rs 250, free from Rs 5,000.

import { Body, ConflictException, Controller, Delete, Get, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser, User } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PositiveIntPipe } from '../common/pipes/id.pipes';
import { STAGES, trace } from '../common/request-context';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';
import { StoreService } from '../store/store.service';

export const MAX_QTY = 10;
export const SHIPPING_FEE = 250;
export const FREE_SHIPPING_FROM = 5000;

export class AddItemDto {
  @IsInt() @Min(1)
  productId: number;

  @IsOptional() @IsInt() @Min(1) @Max(MAX_QTY, { message: `qty can be at most ${MAX_QTY}` })
  qty?: number;
}

export class SetQtyDto {
  @IsInt() @Min(1) @Max(MAX_QTY, { message: `qty can be at most ${MAX_QTY}` })
  qty: number;
}

@Injectable()
export class CartService {
  constructor(private readonly store: StoreService, private readonly products: ProductsService) {}

  view(customerId: string) {
    const lines = [...this.store.cartOf(customerId)].map(([productId, qty]) => {
      const p = this.products.findOne(productId);
      return { productId, name: p.name, unitPrice: p.price, qty, lineTotal: p.price * qty, available: p.stock };
    });
    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
    const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
    return {
      lines,
      items: lines.reduce((n, l) => n + l.qty, 0),
      subtotal,
      shippingFee,
      total: subtotal + shippingFee,
      freeDeliveryIn: Math.max(FREE_SHIPPING_FROM - subtotal, 0)
    };
  }

  private checkStock(productId: number, qty: number) {
    const p = this.products.findOne(productId);
    if (qty > p.stock) throw new ConflictException(`Only ${p.stock} of ${p.name} in stock`);
  }

  add(customerId: string, dto: AddItemDto) {
    const cart = this.store.cartOf(customerId);
    const newQty = (cart.get(dto.productId) ?? 0) + (dto.qty ?? 1);
    if (newQty > MAX_QTY) throw new ConflictException(`You can have at most ${MAX_QTY} of one item`);
    this.checkStock(dto.productId, newQty);
    cart.set(dto.productId, newQty);
    return this.view(customerId);
  }

  setQty(customerId: string, productId: number, qty: number) {
    const cart = this.store.cartOf(customerId);
    if (!cart.has(productId)) throw new NotFoundException(`Product ${productId} is not in your cart`);
    this.checkStock(productId, qty);
    cart.set(productId, qty);
    return this.view(customerId);
  }

  remove(customerId: string, productId: number) {
    if (!this.store.cartOf(customerId).delete(productId)) {
      throw new NotFoundException(`Product ${productId} is not in your cart`);
    }
    return this.view(customerId);
  }

  clear(customerId: string) {
    this.store.cartOf(customerId).clear();
    return this.view(customerId);
  }
}

@Controller('cart')
@Roles('customer') // class-level: every cart route needs a customer
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  view(@User() user: CurrentUser) {
    trace(STAGES.controller, `CartController.view(${user.id})`);
    return this.cart.view(user.id);
  }

  @Post('items')
  add(@User() user: CurrentUser, @Body() dto: AddItemDto) {
    trace(STAGES.controller, `CartController.add(${user.id}, product ${dto.productId})`);
    return this.cart.add(user.id, dto);
  }

  @Patch('items/:productId')
  setQty(@User() user: CurrentUser, @Param('productId', PositiveIntPipe) productId: number, @Body() dto: SetQtyDto) {
    trace(STAGES.controller, `CartController.setQty(${user.id}, ${productId})`);
    return this.cart.setQty(user.id, productId, dto.qty);
  }

  @Delete('items/:productId')
  remove(@User() user: CurrentUser, @Param('productId', PositiveIntPipe) productId: number) {
    trace(STAGES.controller, `CartController.remove(${user.id}, ${productId})`);
    return this.cart.remove(user.id, productId);
  }

  @Delete()
  clear(@User() user: CurrentUser) {
    trace(STAGES.controller, `CartController.clear(${user.id})`);
    return this.cart.clear(user.id);
  }
}

@Module({
  imports: [ProductsModule],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService]
})
export class CartModule {}
