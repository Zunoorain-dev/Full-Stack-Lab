import { SetMetadata } from '@nestjs/common';

export type Role = 'admin' | 'customer';
export const ROLES_KEY = 'roles';

/**
 * Marks which roles may call a route, e.g. @Roles('admin').
 * The RolesGuard reads this metadata with the Reflector.
 * Routes without @Roles are public.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
