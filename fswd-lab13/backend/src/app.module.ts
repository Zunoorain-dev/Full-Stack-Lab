import { Controller, Get, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RolesGuard } from './common/guards/roles.guard';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { RequestContextMiddleware } from './common/middleware/request-context.middleware';
import { AppValidationPipe } from './common/pipes/validation.pipe';
import { STAGES, trace } from './common/request-context';
import { CartModule } from './cart/cart';
import { OrdersModule } from './orders/orders';
import { ProductsModule } from './products/products.module';
import { ReviewsModule } from './reviews/reviews';
import { StoreModule } from './store/store.module';

@Controller()
class InfoController {
  @Get()
  info() {
    trace(STAGES.controller, 'InfoController.info');
    return {
      name: 'Kaarigar Store API - Lab 9 (NestJS request flow)',
      flow: 'middleware > guard > interceptor > pipe > controller > interceptor > (exception filter) > response',
      identify: 'headers  x-role: admin | customer   and   x-customer-id: <name>  (customers only)',
      routes: ['/api/products', '/api/products/categories', '/api/products/:id/reviews', '/api/cart', '/api/orders']
    };
  }
}

@Module({
  imports: [StoreModule, ProductsModule, ReviewsModule, CartModule, OrdersModule],
  controllers: [InfoController],
  providers: [
    // Registered as app-wide providers so Nest can inject dependencies (RolesGuard needs Reflector)
    { provide: APP_GUARD, useClass: RolesGuard }, //              stage 2
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor }, // stages 3 + 6
    { provide: APP_PIPE, useClass: AppValidationPipe }, //          stage 4
    { provide: APP_FILTER, useClass: AllExceptionsFilter } //        stage 7
  ]
})
export class AppModule implements NestModule {
  // stage 1: middleware for every route
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('{*splat}'); // Express 5 wildcard syntax
  }
}
