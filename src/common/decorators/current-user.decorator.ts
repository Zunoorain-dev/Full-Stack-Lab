import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from './roles.decorator';

export interface CurrentUser {
  id: string;
  role: Role;
}

/** Custom parameter decorator: gives the controller the user that RolesGuard identified. */
export const User = createParamDecorator((_data: unknown, ctx: ExecutionContext): CurrentUser => {
  return ctx.switchToHttp().getRequest().user;
});
