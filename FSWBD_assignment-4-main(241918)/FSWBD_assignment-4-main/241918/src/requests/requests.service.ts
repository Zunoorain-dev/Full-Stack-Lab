import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import {
  ACTIVE_REQUEST_STATUSES,
  RequestStatus,
  Role,
  TECHNICIAN_WORKLOAD_STATUSES,
} from '../common/enums';
import {
  AssignmentRecord,
  FeedbackRecord,
  FixFlowStore,
  ServiceRequestRecord,
  StatusHistoryRecord,
} from '../storage/storage.interface';
import { FIXFLOW_STORE } from '../storage/storage.tokens';
import { AssignRequestDto } from './dto/assign-request.dto';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { CreateRequestDto } from './dto/create-request.dto';
import { ListRequestsQueryDto } from './dto/list-requests-query.dto';
import { ReopenRequestDto } from './dto/reopen-request.dto';
import { ResolveRequestDto } from './dto/resolve-request.dto';
import { UpdateRequestDto } from './dto/update-request.dto';

const MAX_ACTIVE_REQUESTS_PER_REQUESTER = 5;
const MAX_ACTIVE_JOBS_PER_TECHNICIAN = 3;

export interface PaginatedRequestsResult {
  items: ServiceRequestRecord[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface RequestDetailsResult {
  request: ServiceRequestRecord;
  assignment: AssignmentRecord | null;
  history: StatusHistoryRecord[];
  feedback: FeedbackRecord | null;
}

@Injectable()
export class RequestsService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
  ) {}

  private async getRequestOrThrow(id: number): Promise<ServiceRequestRecord> {
    const request = await this.store.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Service request ${id} not found`);
    }
    return request;
  }

  private assertCanViewRequest(
    request: ServiceRequestRecord,
    actor: AuthenticatedUser,
  ): void {
    if (actor.role === Role.DISPATCHER) {
      return;
    }
    if (actor.role === Role.REQUESTER && request.requesterId === actor.id) {
      return;
    }
    if (
      actor.role === Role.TECHNICIAN &&
      request.assignedTechnicianId === actor.id
    ) {
      return;
    }
    throw new ForbiddenException(
      'You do not have permission to access this service request',
    );
  }

  private assertIsOwner(
    request: ServiceRequestRecord,
    actor: AuthenticatedUser,
  ): void {
    if (request.requesterId !== actor.id) {
      throw new ForbiddenException(
        'Only the owning requester can perform this action',
      );
    }
  }

  private assertIsAssignedTechnician(
    request: ServiceRequestRecord,
    actor: AuthenticatedUser,
  ): void {
    if (request.assignedTechnicianId !== actor.id) {
      throw new ForbiddenException(
        'Only the assigned technician can perform this action',
      );
    }
  }

  private async assertEligibleCategory(categoryId: number): Promise<void> {
    const category = await this.store.findCategoryById(categoryId);
    if (!category) {
      throw new NotFoundException(`Category ${categoryId} not found`);
    }
    if (!category.active) {
      throw new BadRequestException(
        `Category "${category.name}" is inactive and cannot be used for new requests`,
      );
    }
  }

  private async countActiveRequestsForRequester(
    requesterId: number,
  ): Promise<number> {
    const all = await this.store.listRequests();
    return all.filter(
      (r) =>
        r.requesterId === requesterId && ACTIVE_REQUEST_STATUSES.has(r.status),
    ).length;
  }

  private async countActiveJobsForTechnician(
    technicianId: number,
  ): Promise<number> {
    const all = await this.store.listRequests();
    return all.filter(
      (r) =>
        r.assignedTechnicianId === technicianId &&
        TECHNICIAN_WORKLOAD_STATUSES.has(r.status),
    ).length;
  }

  async create(
    dto: CreateRequestDto,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      await this.assertEligibleCategory(dto.categoryId);

      const activeCount = await this.countActiveRequestsForRequester(actor.id);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester active request limit (${MAX_ACTIVE_REQUESTS_PER_REQUESTER}) reached`,
        );
      }

      const created = await this.store.createRequest({
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        status: RequestStatus.OPEN,
        requesterId: actor.id,
        assignedTechnicianId: null,
        completedByTechnicianId: null,
        resolutionNote: null,
      });

      await this.store.addHistoryEntry({
        requestId: created.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: actor.id,
        note: 'Request created',
      });

      return created;
    });
  }

  async list(
    query: ListRequestsQueryDto,
    actor: AuthenticatedUser,
  ): Promise<PaginatedRequestsResult> {
    const all = await this.store.listRequests();

    // 1. Scope by role before filtering or paginating
    let scoped: ServiceRequestRecord[];
    if (actor.role === Role.REQUESTER) {
      scoped = all.filter((r) => r.requesterId === actor.id);
    } else if (actor.role === Role.TECHNICIAN) {
      scoped = all.filter((r) => r.assignedTechnicianId === actor.id);
    } else {
      scoped = all;
    }

    // 2. Apply combined filters
    const searchLower = query.search?.toLowerCase();
    const filtered = scoped.filter((r) => {
      if (searchLower && !r.title.toLowerCase().includes(searchLower)) {
        return false;
      }
      if (query.categoryId !== undefined && r.categoryId !== query.categoryId) {
        return false;
      }
      if (query.status !== undefined && r.status !== query.status) {
        return false;
      }
      if (query.priority !== undefined && r.priority !== query.priority) {
        return false;
      }
      return true;
    });

    // 3. Sort newest first, using ID as tie-breaker
    filtered.sort((a, b) => {
      const timeDiff = b.createdAt.getTime() - a.createdAt.getTime();
      if (timeDiff !== 0) {
        return timeDiff;
      }
      return b.id - a.id;
    });

    // 4. Paginate
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const totalItems = filtered.length;
    const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
    const startIndex = (page - 1) * limit;
    const items = filtered.slice(startIndex, startIndex + limit);

    return {
      items,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
      },
    };
  }

  // Used by the dispatcher UI. The assign endpoint still enforces every rule
  // in its transaction, so a stale browser list cannot bypass capacity checks.
  async eligibleTechnicians(id: number) {
    const request = await this.getRequestOrThrow(id);
    if (request.status !== RequestStatus.OPEN) return [];
    const [users, requests] = await Promise.all([
      this.store.listUsers(), this.store.listRequests(),
    ]);
    return users
      .filter(user => user.role === Role.TECHNICIAN &&
        user.supportedCategoryIds.includes(request.categoryId))
      .map(user => ({
        id: user.id,
        fullName: user.fullName,
        currentWorkload: requests.filter(job =>
          job.assignedTechnicianId === user.id &&
          TECHNICIAN_WORKLOAD_STATUSES.has(job.status)).length,
      }))
      .filter(user => user.currentWorkload < MAX_ACTIVE_JOBS_PER_TECHNICIAN)
      .sort((a, b) => a.currentWorkload - b.currentWorkload || a.id - b.id);
  }

  async getDetails(
    id: number,
    actor: AuthenticatedUser,
  ): Promise<RequestDetailsResult> {
    const request = await this.getRequestOrThrow(id);
    this.assertCanViewRequest(request, actor);

    const [assignment, history, feedback] = await Promise.all([
      this.store.findActiveAssignmentByRequestId(id),
      this.store.listHistoryByRequestId(id),
      this.store.findFeedbackByRequestId(id),
    ]);

    return {
      request,
      assignment: assignment ?? null,
      history,
      feedback: feedback ?? null,
    };
  }

  async update(
    id: number,
    dto: UpdateRequestDto,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    if (
      dto.title === undefined &&
      dto.description === undefined &&
      dto.categoryId === undefined &&
      dto.building === undefined &&
      dto.room === undefined &&
      dto.priority === undefined
    ) {
      throw new BadRequestException('Update body must not be empty');
    }

    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsOwner(request, actor);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot edit request in status ${request.status}; only OPEN requests can be edited`,
        );
      }

      if (dto.categoryId !== undefined) {
        await this.assertEligibleCategory(dto.categoryId);
      }

      const updated = await this.store.updateRequest(id, {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
        ...(dto.building !== undefined ? { building: dto.building } : {}),
        ...(dto.room !== undefined ? { room: dto.room } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      });

      return updated!;
    });
  }

  async cancel(
    id: number,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsOwner(request, actor);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot cancel request in status ${request.status}; only OPEN requests can be cancelled`,
        );
      }

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.CANCELLED,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.CANCELLED,
        actorId: actor.id,
        note: 'Cancelled by requester',
      });

      return updated!;
    });
  }

  async assign(
    id: number,
    dto: AssignRequestDto,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot assign request in status ${request.status}; only OPEN requests can be assigned`,
        );
      }

      const technician = await this.store.findUserById(dto.technicianId);
      if (!technician) {
        throw new NotFoundException(`Technician ${dto.technicianId} not found`);
      }

      if (technician.role !== Role.TECHNICIAN) {
        throw new BadRequestException(
          `User ${dto.technicianId} does not have the TECHNICIAN role`,
        );
      }

      if (!technician.supportedCategoryIds.includes(request.categoryId)) {
        throw new BadRequestException(
          `Technician ${technician.fullName} does not support category ${request.categoryId}`,
        );
      }

      const activeJobs = await this.countActiveJobsForTechnician(
        technician.id,
      );
      if (activeJobs >= MAX_ACTIVE_JOBS_PER_TECHNICIAN) {
        throw new ConflictException(
          `Technician ${technician.fullName} has reached the maximum active workload (${MAX_ACTIVE_JOBS_PER_TECHNICIAN})`,
        );
      }

      await this.store.deactivateAssignmentsForRequest(id);
      await this.store.createAssignment({
        requestId: id,
        technicianId: technician.id,
        assignedById: actor.id,
        active: true,
      });

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.ASSIGNED,
        assignedTechnicianId: technician.id,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.ASSIGNED,
        actorId: actor.id,
        note: `Assigned to technician #${technician.id} (${technician.fullName})`,
      });

      return updated!;
    });
  }

  async start(
    id: number,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsAssignedTechnician(request, actor);

      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException(
          `Cannot start request in status ${request.status}; expected ASSIGNED`,
        );
      }

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.IN_PROGRESS,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.IN_PROGRESS,
        actorId: actor.id,
        note: 'Work started by technician',
      });

      return updated!;
    });
  }

  async resolve(
    id: number,
    dto: ResolveRequestDto,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsAssignedTechnician(request, actor);

      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException(
          `Cannot resolve request in status ${request.status}; expected IN_PROGRESS`,
        );
      }

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.RESOLVED,
        resolutionNote: dto.resolutionNote,
        completedByTechnicianId: actor.id,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.IN_PROGRESS,
        newStatus: RequestStatus.RESOLVED,
        actorId: actor.id,
        note: dto.resolutionNote,
      });

      return updated!;
    });
  }

  async close(
    id: number,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsOwner(request, actor);

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Cannot close request in status ${request.status}; expected RESOLVED`,
        );
      }

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.CLOSED,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.CLOSED,
        actorId: actor.id,
        note: 'Completion confirmed by requester',
      });

      return updated!;
    });
  }

  async reopen(
    id: number,
    dto: ReopenRequestDto,
    actor: AuthenticatedUser,
  ): Promise<ServiceRequestRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsOwner(request, actor);

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Cannot reopen request in status ${request.status}; expected RESOLVED`,
        );
      }

      const activeCount = await this.countActiveRequestsForRequester(actor.id);
      if (activeCount >= MAX_ACTIVE_REQUESTS_PER_REQUESTER) {
        throw new ConflictException(
          `Requester active request limit (${MAX_ACTIVE_REQUESTS_PER_REQUESTER}) reached; cannot reopen`,
        );
      }

      await this.store.deactivateAssignmentsForRequest(id);

      const updated = await this.store.updateRequest(id, {
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
      });

      await this.store.addHistoryEntry({
        requestId: id,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.OPEN,
        actorId: actor.id,
        note: dto.reason,
      });

      return updated!;
    });
  }

  async submitFeedback(
    id: number,
    dto: CreateFeedbackDto,
    actor: AuthenticatedUser,
  ): Promise<FeedbackRecord> {
    return this.store.withLock(async () => {
      const request = await this.getRequestOrThrow(id);
      this.assertIsOwner(request, actor);

      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException(
          `Cannot submit feedback for request in status ${request.status}; request must be CLOSED`,
        );
      }

      const existing = await this.store.findFeedbackByRequestId(id);
      if (existing) {
        throw new ConflictException(
          'Feedback has already been submitted for this request',
        );
      }

      if (!request.completedByTechnicianId) {
        throw new ConflictException(
          'No completing technician recorded for this request',
        );
      }

      return this.store.createFeedback({
        requestId: id,
        requesterId: actor.id,
        technicianId: request.completedByTechnicianId,
        rating: dto.rating,
        comment: dto.comment ?? null,
      });
    });
  }
}
