import { Injectable } from '@nestjs/common';
import {
  AssignmentRecord,
  CategoryRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
  UserRecord,
} from './storage.interface';

@Injectable()
export class InMemoryFixFlowStore implements FixFlowStore {
  private users: UserRecord[] = [];
  private categories: CategoryRecord[] = [];
  private requests: ServiceRequestRecord[] = [];
  private assignments: AssignmentRecord[] = [];
  private history: StatusHistoryRecord[] = [];
  private feedback: FeedbackRecord[] = [];

  private nextUserId = 1;
  private nextCategoryId = 1;
  private nextRequestId = 1;
  private nextAssignmentId = 1;
  private nextHistoryId = 1;
  private nextFeedbackId = 1;

  private lockQueue: Promise<void> = Promise.resolve();

  async withLock<T>(fn: () => Promise<T> | T): Promise<T> {
    const previous = this.lockQueue;
    let release!: () => void;
    this.lockQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  async findUserById(id: number): Promise<UserRecord | undefined> {
    const user = this.users.find((u) => u.id === id);
    return user ? { ...user, supportedCategoryIds: [...user.supportedCategoryIds] } : undefined;
  }

  async findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined> {
    const user = this.users.find((u) => u.email === normalizedEmail);
    return user ? { ...user, supportedCategoryIds: [...user.supportedCategoryIds] } : undefined;
  }

  async listUsers(): Promise<UserRecord[]> {
    return this.users.map((u) => ({
      ...u,
      supportedCategoryIds: [...u.supportedCategoryIds],
    }));
  }

  async createUser(
    data: Omit<UserRecord, 'id' | 'createdAt'>,
  ): Promise<UserRecord> {
    const record: UserRecord = {
      ...data,
      supportedCategoryIds: [...data.supportedCategoryIds],
      id: this.nextUserId++,
      createdAt: new Date(),
    };
    this.users.push(record);
    return { ...record, supportedCategoryIds: [...record.supportedCategoryIds] };
  }

  async findCategoryById(id: number): Promise<CategoryRecord | undefined> {
    const cat = this.categories.find((c) => c.id === id);
    return cat ? { ...cat } : undefined;
  }

  async findCategoryByName(name: string): Promise<CategoryRecord | undefined> {
    const normalized = name.trim().toLowerCase();
    const cat = this.categories.find(
      (c) => c.name.trim().toLowerCase() === normalized,
    );
    return cat ? { ...cat } : undefined;
  }

  async listCategories(onlyActive = false): Promise<CategoryRecord[]> {
    const filtered = onlyActive
      ? this.categories.filter((c) => c.active)
      : this.categories;
    return filtered.map((c) => ({ ...c }));
  }

  async createCategory(
    data: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CategoryRecord> {
    const now = new Date();
    const record: CategoryRecord = {
      ...data,
      id: this.nextCategoryId++,
      createdAt: now,
      updatedAt: now,
    };
    this.categories.push(record);
    return { ...record };
  }

  async updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord | undefined> {
    const idx = this.categories.findIndex((c) => c.id === id);
    if (idx === -1) return undefined;
    const updated: CategoryRecord = {
      ...this.categories[idx],
      ...patch,
      updatedAt: new Date(),
    };
    this.categories[idx] = updated;
    return { ...updated };
  }

  async findRequestById(id: number): Promise<ServiceRequestRecord | undefined> {
    const req = this.requests.find((r) => r.id === id);
    return req ? { ...req } : undefined;
  }

  async listRequests(): Promise<ServiceRequestRecord[]> {
    return this.requests.map((r) => ({ ...r }));
  }

  async createRequest(
    data: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ServiceRequestRecord> {
    const now = new Date();
    const record: ServiceRequestRecord = {
      ...data,
      id: this.nextRequestId++,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.push(record);
    return { ...record };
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
    const idx = this.requests.findIndex((r) => r.id === id);
    if (idx === -1) return undefined;
    const updated: ServiceRequestRecord = {
      ...this.requests[idx],
      ...patch,
      updatedAt: new Date(),
    };
    this.requests[idx] = updated;
    return { ...updated };
  }

  async findActiveAssignmentByRequestId(
    requestId: number,
  ): Promise<AssignmentRecord | undefined> {
    const assignment = this.assignments.find(
      (a) => a.requestId === requestId && a.active,
    );
    return assignment ? { ...assignment } : undefined;
  }

  async createAssignment(
    data: Omit<AssignmentRecord, 'id' | 'assignedAt'>,
  ): Promise<AssignmentRecord> {
    const record: AssignmentRecord = {
      ...data,
      id: this.nextAssignmentId++,
      assignedAt: new Date(),
    };
    this.assignments.push(record);
    return { ...record };
  }

  async deactivateAssignmentsForRequest(requestId: number): Promise<void> {
    for (const assignment of this.assignments) {
      if (assignment.requestId === requestId && assignment.active) {
        assignment.active = false;
      }
    }
  }

  async listHistoryByRequestId(
    requestId: number,
  ): Promise<StatusHistoryRecord[]> {
    return this.history
      .filter((h) => h.requestId === requestId)
      .sort((a, b) => a.id - b.id)
      .map((h) => ({ ...h }));
  }

  async addHistoryEntry(
    data: Omit<StatusHistoryRecord, 'id' | 'timestamp'>,
  ): Promise<StatusHistoryRecord> {
    const record: StatusHistoryRecord = {
      ...data,
      id: this.nextHistoryId++,
      timestamp: new Date(),
    };
    this.history.push(record);
    return { ...record };
  }

  async findFeedbackByRequestId(
    requestId: number,
  ): Promise<FeedbackRecord | undefined> {
    const fb = this.feedback.find((f) => f.requestId === requestId);
    return fb ? { ...fb } : undefined;
  }

  async listFeedback(): Promise<FeedbackRecord[]> {
    return this.feedback.map((f) => ({ ...f }));
  }

  async createFeedback(
    data: Omit<FeedbackRecord, 'id' | 'createdAt'>,
  ): Promise<FeedbackRecord> {
    const record: FeedbackRecord = {
      ...data,
      id: this.nextFeedbackId++,
      createdAt: new Date(),
    };
    this.feedback.push(record);
    return { ...record };
  }

  async clearAll(): Promise<void> {
    this.users = [];
    this.categories = [];
    this.requests = [];
    this.assignments = [];
    this.history = [];
    this.feedback = [];

    this.nextUserId = 1;
    this.nextCategoryId = 1;
    this.nextRequestId = 1;
    this.nextAssignmentId = 1;
    this.nextHistoryId = 1;
    this.nextFeedbackId = 1;
  }
}
