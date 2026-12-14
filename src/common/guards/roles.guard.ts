import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role, ROLES_KEY } from '../decorators/roles.decorator';
import { STAGES, trace } from '../request-context';

const CUSTOMER_ID = /^[a-z0-9_-]{3,30}$/;

/**
 * STAGE 2 - Guard (decides IF the request may reach the controller).
 *
 * This lab has no login system, so the caller says who they are with headers:
 *   x-role: admin | customer
 *   x-customer-id: shahzeb        (needed for customer routes: cart, orders, reviews)
 *
 * Registered globally; it only blocks routes that carry @Roles(...).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass()
    ]);
    const req = context.switchToHttp().getRequest();
    const where = `${context.getClass().name}.${context.getHandler().name}`;

    const role = String(req.header('x-role') ?? '').toLowerCase();
    const customerId = String(req.header('x-customer-id') ?? '').toLowerCase();
    if (role === 'admin') req.user = { id: 'admin', role: 'admin' };
    else if (role === 'customer' && CUSTOMER_ID.test(customerId)) req.user = { id: customerId, role: 'customer' };

    if (!allowed || allowed.length === 0) {
      trace(STAGES.guard, `${where} is public -> allowed`);
      return true;
    }

    if (role === 'customer' && !req.user) {
      trace(STAGES.guard, `${where} blocked: missing/invalid x-customer-id`);
      throw new UnauthorizedException('Send the header "x-customer-id" (3-30 letters, numbers, - or _)');
    }
    if (!req.user) {
      trace(STAGES.guard, `${where} blocked: no x-role header`);
      throw new UnauthorizedException(`Send the header "x-role" (${allowed.join(' or ')})`);
    }
    if (!allowed.includes(req.user.role)) {
      trace(STAGES.guard, `${where} blocked: role "${req.user.role}" not in [${allowed.join(', ')}]`);
      throw new ForbiddenException(`Only ${allowed.join(' or ')} can do this`);
    }

    trace(STAGES.guard, `${where} allowed for ${req.user.role} "${req.user.id}"`);
    return true;
  }
}
