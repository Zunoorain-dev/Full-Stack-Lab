import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { DataSource, EntityManager } from 'typeorm';
import {
  AssignmentRecord,
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
  UserRecord,
} from '../storage/storage.interface';
import { AssignmentEntity } from './entities/assignment.entity';
import { CategoryEntity } from './entities/category.entity';
import { FeedbackEntity } from './entities/feedback.entity';
import { ServiceRequestEntity } from './entities/service-request.entity';
import { StatusHistoryEntity } from './entities/status-history.entity';
import { UserEntity } from './entities/user.entity';

@Injectable()
export class TypeOrmFixFlowStore implements FixFlowStore {
  private readonly txStorage = new AsyncLocalStorage<EntityManager>();

  constructor(private readonly dataSource: DataSource) {}

  private get manager(): EntityManager {
    return this.txStorage.getStore() ?? this.dataSource.manager;
  }

  async withLock<T>(fn: () => Promise<T> | T): Promise<T> {
    if (this.txStorage.getStore()) {
      return fn();
    }
    return this.dataSource.transaction(async (transactionalManager) => {
      // Acquire a transaction-scoped advisory lock in PostgreSQL so concurrent
      // capacity/state check-and-update operations serialize cleanly without 40001 retries.
      await transactionalManager.query('SELECT pg_advisory_xact_lock(742910)');
      return this.txStorage.run(transactionalManager, () => fn());
    });
  }

  // Users
  async findUserById(id: number): Promise<UserRecord | undefined> {
    const user = await this.manager.findOne(UserEntity, { where: { id } });
    return user ?? undefined;
  }

  async findUserByEmail(
    normalizedEmail: string,
  ): Promise<UserRecord | undefined> {
    const user = await this.manager.findOne(UserEntity, {
      where: { email: normalizedEmail },
    });
    return user ?? undefined;
  }

  async listUsers(): Promise<UserRecord[]> {
    return this.manager.find(UserEntity, { order: { id: 'ASC' } });
  }

  async createUser(
    data: Omit<UserRecord, 'id' | 'createdAt'>,
  ): Promise<UserRecord> {
    const entity = this.manager.create(UserEntity, data);
    return this.manager.save(UserEntity, entity);
  }

  // Categories
  async findCategoryById(id: number): Promise<CategoryRecord | undefined> {
    const cat = await this.manager.findOne(CategoryEntity, { where: { id } });
    return cat ?? undefined;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | undefined> {
    const normalized = name.trim().toLowerCase();
    const cat = await this.manager
      .createQueryBuilder(CategoryEntity, 'c')
      .where('LOWER(TRIM(c.name)) = :normalized', { normalized })
      .getOne();
    return cat ?? undefined;
  }

  async listCategories(onlyActive = false): Promise<CategoryRecord[]> {
    if (onlyActive) {
      return this.manager.find(CategoryEntity, {
        where: { active: true },
        order: { id: 'ASC' },
      });
    }
    return this.manager.find(CategoryEntity, { order: { id: 'ASC' } });
  }

  async createCategory(
    data: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CategoryRecord> {
    const entity = this.manager.create(CategoryEntity, data);
    return this.manager.save(CategoryEntity, entity);
  }

  async updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord | undefined> {
    const existing = await this.findCategoryById(id);
    if (!existing) return undefined;
    Object.assign(existing, patch);
    return this.manager.save(CategoryEntity, existing);
  }

  // Service Requests
  async findRequestById(
    id: number,
  ): Promise<ServiceRequestRecord | undefined> {
    const req = await this.manager.findOne(ServiceRequestEntity, {
      where: { id },
    });
    return req ?? undefined;
  }

  async listRequests(): Promise<ServiceRequestRecord[]> {
    return this.manager.find(ServiceRequestEntity, { order: { id: 'ASC' } });
  }

  async createRequest(
    data: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ServiceRequestRecord> {
    const entity = this.manager.create(ServiceRequestEntity, data);
    return this.manager.save(ServiceRequestEntity, entity);
  }

  async updateRequest(
    id: number,
    patch: Partial<
      Pick<
        ServiceRequestRecord,
        | 'title'
        | 'description'
        | 'categoryId'
        | 'building'
        | 'room'
        | 'priority'
        | 'status'
        | 'assignedTechnicianId'
        | 'completedByTechnicianId'
        | 'resolutionNote'
      >
    >,
  ): Promise<ServiceRequestRecord | undefined> {
    const existing = await this.findRequestById(id);
    if (!existing) return undefined;
    Object.assign(existing, patch);
    return this.manager.save(ServiceRequestEntity, existing);
  }

  // Assignments
  async findActiveAssignmentByRequestId(
    requestId: number,
  ): Promise<AssignmentRecord | undefined> {
    const assignment = await this.manager.findOne(AssignmentEntity, {
      where: { requestId, active: true },
      order: { id: 'DESC' },
    });
    return assignment ?? undefined;
  }

  async createAssignment(
    data: Omit<AssignmentRecord, 'id' | 'assignedAt'>,
  ): Promise<AssignmentRecord> {
    const entity = this.manager.create(AssignmentEntity, data);
    return this.manager.save(AssignmentEntity, entity);
  }

  async deactivateAssignmentsForRequest(requestId: number): Promise<void> {
    await this.manager.update(
      AssignmentEntity,
      { requestId, active: true },
      { active: false },
    );
  }

  // Status History
  async listHistoryByRequestId(
    requestId: number,
  ): Promise<StatusHistoryRecord[]> {
    return this.manager.find(StatusHistoryEntity, {
      where: { requestId },
      order: { id: 'ASC' },
    });
  }

  async addHistoryEntry(
    data: Omit<StatusHistoryRecord, 'id' | 'timestamp'>,
  ): Promise<StatusHistoryRecord> {
    const entity = this.manager.create(StatusHistoryEntity, data);
    return this.manager.save(StatusHistoryEntity, entity);
  }

  // Feedback
  async findFeedbackByRequestId(
    requestId: number,
  ): Promise<FeedbackRecord | undefined> {
    const fb = await this.manager.findOne(FeedbackEntity, {
      where: { requestId },
    });
    return fb ?? undefined;
  }

  async listFeedback(): Promise<FeedbackRecord[]> {
    return this.manager.find(FeedbackEntity, { order: { id: 'ASC' } });
  }

  async createFeedback(
    data: Omit<FeedbackRecord, 'id' | 'createdAt'>,
  ): Promise<FeedbackRecord> {
    const entity = this.manager.create(FeedbackEntity, data);
    return this.manager.save(FeedbackEntity, entity);
  }

  async clearAll(): Promise<void> {
    await this.dataSource.query(
      'TRUNCATE TABLE "feedback", "status_history", "assignments", "service_requests", "categories", "users" RESTART IDENTITY CASCADE',
    );
  }
}
