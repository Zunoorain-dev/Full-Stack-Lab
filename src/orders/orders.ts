// Orders feature: checkout, history, cancel (customer) and status changes (admin).

import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { CurrentUser, User } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { OrderIdPipe } from '../common/pipes/id.pipes';
import { STAGES, trace } from '../common/request-context';
import { CartModule, CartService } from '../cart/cart';
import { Order, OrderStatus, StoreService } from '../store/store.service';

const trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
};

export class CheckoutDto {
  @trim() @IsString() @Length(3, 60)
  fullName: string;

  @Matches(/^03\d{9}$/, { message: 'phone must be 11 digits like 03001234567' })
  phone: string;

  @trim() @IsString() @Length(8, 150)
  address: string;

  @trim() @IsString() @Length(2, 40)
  city: string;

  @IsIn(['cod', 'card', 'easypaisa', 'jazzcash'])
  paymentMethod: string;
}

export class UpdateStatusDto {
  @IsIn(STATUSES)
  status: OrderStatus;
}

export class OrderQueryDto {
  @IsOptional() @IsIn(STATUSES)
  status?: OrderStatus;
}

@Injectable()
export class OrdersService {
  constructor(private readonly store: StoreService, private readonly cart: CartService) {}

  private restock(order: Order) {
    for (const item of order.items) {
      const product = this.store.products.find((p) => p.id === item.productId);
      if (product) product.stock += item.qty;
    }
  }

  checkout(customerId: string, dto: CheckoutDto): Order {
    const summary = this.cart.view(customerId);
    if (summary.lines.length === 0) throw new BadRequestException('Your cart is empty');

    // check everything first, then change anything (all-or-nothing)
    const short = summary.lines.filter((l) => l.qty > l.available);
    if (short.length) throw new ConflictException(short.map((l) => `Only ${l.available} of ${l.name} left`));

    for (const line of summary.lines) this.store.products.find((p) => p.id === line.productId)!.stock -= line.qty;

    const now = new Date().toISOString();
    const order: Order = {
      id: this.store.newOrderId(),
      customerId,
      status: 'pending',
      items: summary.lines.map(({ productId, name, unitPrice, qty }) => ({ productId, name, unitPrice, qty })),
      subtotal: summary.subtotal,
      shippingFee: summary.shippingFee,
      total: summary.total,
      ...dto,
      createdAt: now,
      updatedAt: now
    };
    this.store.orders.push(order);
    this.store.cartOf(customerId).clear();
    return order;
  }

  list(user: CurrentUser, status?: OrderStatus) {
    return this.store.orders
      .filter((o) => (user.role === 'admin' || o.customerId === user.id) && (!status || o.status === status))
      .sort((a, b) => b.id.localeCompare(a.id));
  }

  findFor(user: CurrentUser, id: string): Order {
    const order = this.store.orders.find((o) => o.id === id);
    // other customers get 404, so order numbers cannot be probed
    if (!order || (user.role !== 'admin' && order.customerId !== user.id)) throw new NotFoundException(`Order ${id} was not found`);
    return order;
  }

  cancel(user: CurrentUser, id: string): Order {
    const order = this.findFor(user, id);
    if (!['pending', 'confirmed'].includes(order.status)) {
      throw new ConflictException(`A ${order.status} order cannot be cancelled`);
    }
    this.restock(order);
    order.status = 'cancelled';
    order.updatedAt = new Date().toISOString();
    return order;
  }

  setStatus(user: CurrentUser, id: string, status: OrderStatus): Order {
    const order = this.findFor(user, id);
    if (!NEXT[order.status].includes(status)) {
      throw new ConflictException(`Cannot go from ${order.status} to ${status} (allowed: ${NEXT[order.status].join(', ') || 'none'})`);
    }
    if (status === 'cancelled') this.restock(order);
    order.status = status;
    order.updatedAt = new Date().toISOString();
    return order;
  }
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @Roles('customer')
  checkout(@User() user: CurrentUser, @Body() dto: CheckoutDto) {
    trace(STAGES.controller, `OrdersController.checkout(${user.id})`);
    return this.orders.checkout(user.id, dto);
  }

  @Get()
  @Roles('customer', 'admin')
  list(@User() user: CurrentUser, @Query() query: OrderQueryDto) {
    trace(STAGES.controller, `OrdersController.list(${user.id})`);
    return this.orders.list(user, query.status);
  }

  @Get(':id')
  @Roles('customer', 'admin')
  findOne(@User() user: CurrentUser, @Param('id', OrderIdPipe) id: string) {
    trace(STAGES.controller, `OrdersController.findOne(${id})`);
    return this.orders.findFor(user, id);
  }

  @Post(':id/cancel')
  @Roles('customer', 'admin')
  @HttpCode(200)
  cancel(@User() user: CurrentUser, @Param('id', OrderIdPipe) id: string) {
    trace(STAGES.controller, `OrdersController.cancel(${id})`);
    return this.orders.cancel(user, id);
  }

  @Patch(':id/status')
  @Roles('admin')
  setStatus(@User() user: CurrentUser, @Param('id', OrderIdPipe) id: string, @Body() dto: UpdateStatusDto) {
    trace(STAGES.controller, `OrdersController.setStatus(${id} -> ${dto.status})`);
    return this.orders.setStatus(user, id, dto.status);
  }
}

@Module({
  imports: [CartModule],
  controllers: [OrdersController],
  providers: [OrdersService]
})
export class OrdersModule {}
