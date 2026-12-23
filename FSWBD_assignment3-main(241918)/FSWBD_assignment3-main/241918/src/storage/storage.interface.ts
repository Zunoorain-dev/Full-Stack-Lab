import { RequestPriority, RequestStatus, Role } from '../common/enums';

export interface UserRecord {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  supportedCategoryIds: number[];
  createdAt: Date;
}

export interface CategoryRecord {
  id: number;
  name: string;
  description: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceRequestRecord {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  status: RequestStatus;
  requesterId: number;
  assignedTechnicianId: number | null;
  completedByTechnicianId: number | null;
  resolutionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AssignmentRecord {
  id: number;
  requestId: number;
  technicianId: number;
  assignedById: number;
  assignedAt: Date;
  active: boolean;
}

export interface StatusHistoryRecord {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp: Date;
  note: string | null;
}

export interface FeedbackRecord {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

export interface FixFlowStore {
  /**
   * Executes an indivisible read-check-write critical section.
   * Ensures concurrent operations cannot interleave between validation and mutation.
   */
  withLock<T>(fn: () => Promise<T> | T): Promise<T>;

  // Users
  findUserById(id: number): Promise<UserRecord | undefined>;
  findUserByEmail(normalizedEmail: string): Promise<UserRecord | undefined>;
  listUsers(): Promise<UserRecord[]>;
  createUser(
    data: Omit<UserRecord, 'id' | 'createdAt'>,
  ): Promise<UserRecord>;

  // Categories
  findCategoryById(id: number): Promise<CategoryRecord | undefined>;
  findCategoryByName(name: string): Promise<CategoryRecord | undefined>;
  listCategories(onlyActive?: boolean): Promise<CategoryRecord[]>;
  createCategory(
    data: Omit<CategoryRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CategoryRecord>;
  updateCategory(
    id: number,
    patch: Partial<Pick<CategoryRecord, 'name' | 'description' | 'active'>>,
  ): Promise<CategoryRecord | undefined>;

  // Service Requests
  findRequestById(id: number): Promise<ServiceRequestRecord | undefined>;
  listRequests(): Promise<ServiceRequestRecord[]>;
  createRequest(
    data: Omit<ServiceRequestRecord, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ServiceRequestRecord>;
  updateRequest(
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
  ): Promise<ServiceRequestRecord | undefined>;

  // Assignments
  findActiveAssignmentByRequestId(
    requestId: number,
  ): Promise<AssignmentRecord | undefined>;
  createAssignment(
    data: Omit<AssignmentRecord, 'id' | 'assignedAt'>,
  ): Promise<AssignmentRecord>;
  deactivateAssignmentsForRequest(requestId: number): Promise<void>;

  // Status History
  listHistoryByRequestId(requestId: number): Promise<StatusHistoryRecord[]>;
  addHistoryEntry(
    data: Omit<StatusHistoryRecord, 'id' | 'timestamp'>,
  ): Promise<StatusHistoryRecord>;

  // Feedback
  findFeedbackByRequestId(
    requestId: number,
  ): Promise<FeedbackRecord | undefined>;
  listFeedback(): Promise<FeedbackRecord[]>;
  createFeedback(
    data: Omit<FeedbackRecord, 'id' | 'createdAt'>,
  ): Promise<FeedbackRecord>;

  // Lifecycle / Seed helpers
  clearAll(): Promise<void>;
}
