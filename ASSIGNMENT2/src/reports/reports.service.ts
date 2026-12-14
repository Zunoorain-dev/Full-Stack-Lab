import { Inject, Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import {
  RequestStatus,
  Role,
  TECHNICIAN_WORKLOAD_STATUSES,
} from '../common/enums';
import {
  FixFlowStore,
  ServiceRequestRecord,
} from '../storage/storage.interface';
import { FIXFLOW_STORE } from '../storage/storage.tokens';

@Injectable()
export class ReportsService {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
  ) {}

  private countByStatus(
    requests: ServiceRequestRecord[],
    statuses: RequestStatus[],
  ): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const status of statuses) {
      counts[status] = 0;
    }
    for (const req of requests) {
      if (req.status in counts) {
        counts[req.status] += 1;
      }
    }
    return counts;
  }

  async getDashboard(actor: AuthenticatedUser) {
    const [requests, categories, users, feedbackList] = await Promise.all([
      this.store.listRequests(),
      this.store.listCategories(false),
      this.store.listUsers(),
      this.store.listFeedback(),
    ]);

    if (actor.role === Role.REQUESTER) {
      const ownRequests = requests.filter((r) => r.requesterId === actor.id);
      return {
        role: Role.REQUESTER,
        countsByStatus: this.countByStatus(
          ownRequests,
          Object.values(RequestStatus),
        ),
        totalRequests: ownRequests.length,
      };
    }

    if (actor.role === Role.TECHNICIAN) {
      const assignedRequests = requests.filter(
        (r) => r.assignedTechnicianId === actor.id,
      );
      const currentWorkload = assignedRequests.filter((r) =>
        TECHNICIAN_WORKLOAD_STATUSES.has(r.status),
      ).length;

      return {
        role: Role.TECHNICIAN,
        countsByStatus: this.countByStatus(assignedRequests, [
          RequestStatus.ASSIGNED,
          RequestStatus.IN_PROGRESS,
          RequestStatus.RESOLVED,
          RequestStatus.CLOSED,
        ]),
        currentWorkload,
      };
    }

    // DISPATCHER system-wide dashboard
    const countsByStatus = this.countByStatus(
      requests,
      Object.values(RequestStatus),
    );

    const countsByCategory = categories.map((cat) => ({
      categoryId: cat.id,
      name: cat.name,
      active: cat.active,
      count: requests.filter((r) => r.categoryId === cat.id).length,
    }));

    const technicians = users.filter((u) => u.role === Role.TECHNICIAN);
    const technicianWorkload = technicians.map((tech) => {
      const techRequests = requests.filter(
        (r) => r.assignedTechnicianId === tech.id,
      );
      const assignedCount = techRequests.filter(
        (r) => r.status === RequestStatus.ASSIGNED,
      ).length;
      const inProgressCount = techRequests.filter(
        (r) => r.status === RequestStatus.IN_PROGRESS,
      ).length;
      const techFeedback = feedbackList.filter(
        (f) => f.technicianId === tech.id,
      );
      const feedbackCount = techFeedback.length;
      const averageRating =
        feedbackCount === 0
          ? null
          : Math.round(
              (techFeedback.reduce((sum, f) => sum + f.rating, 0) /
                feedbackCount) *
                100,
            ) / 100;

      return {
        technicianId: tech.id,
        fullName: tech.fullName,
        email: tech.email,
        assignedCount,
        inProgressCount,
        currentWorkload: assignedCount + inProgressCount,
        feedbackCount,
        averageRating,
      };
    });

    return {
      role: Role.DISPATCHER,
      totalRequests: requests.length,
      countsByStatus,
      countsByCategory,
      technicianWorkload,
    };
  }
}
