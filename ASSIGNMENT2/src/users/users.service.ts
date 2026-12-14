import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { Role } from '../common/enums';
import { FixFlowStore, UserRecord } from '../storage/storage.interface';
import { FIXFLOW_STORE } from '../storage/storage.tokens';

export interface PublicUser {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: Date;
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
  ) {}

  toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      supportedCategoryIds: [...user.supportedCategoryIds],
      createdAt: user.createdAt,
    };
  }

  async findById(id: number): Promise<UserRecord | undefined> {
    return this.store.findUserById(id);
  }

  async findByEmail(normalizedEmail: string): Promise<UserRecord | undefined> {
    return this.store.findUserByEmail(normalizedEmail);
  }

  async createRequester(params: {
    fullName: string;
    email: string;
    passwordHash: string;
  }): Promise<PublicUser> {
    return this.store.withLock(async () => {
      const existing = await this.store.findUserByEmail(params.email);
      if (existing) {
        throw new ConflictException('Email address is already registered');
      }
      const created = await this.store.createUser({
        fullName: params.fullName,
        email: params.email,
        passwordHash: params.passwordHash,
        role: Role.REQUESTER,
        supportedCategoryIds: [],
      });
      return this.toPublicUser(created);
    });
  }

  async createSeedUser(params: {
    fullName: string;
    email: string;
    passwordHash: string;
    role: Role;
    supportedCategoryIds?: number[];
  }): Promise<PublicUser> {
    return this.store.withLock(async () => {
      const existing = await this.store.findUserByEmail(params.email);
      if (existing) {
        return this.toPublicUser(existing);
      }
      const created = await this.store.createUser({
        fullName: params.fullName,
        email: params.email,
        passwordHash: params.passwordHash,
        role: params.role,
        supportedCategoryIds: params.supportedCategoryIds ?? [],
      });
      return this.toPublicUser(created);
    });
  }

  async listTechnicians(): Promise<UserRecord[]> {
    const all = await this.store.listUsers();
    return all.filter((u) => u.role === Role.TECHNICIAN);
  }
}
