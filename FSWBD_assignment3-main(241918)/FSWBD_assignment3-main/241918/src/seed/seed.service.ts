import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { RequestPriority, RequestStatus, Role } from '../common/enums';
import { FixFlowStore } from '../storage/storage.interface';
import { FIXFLOW_STORE } from '../storage/storage.tokens';

export const DEMO_ACCOUNTS_PASSWORD = 'Password123!';

@Injectable()
export class SeedService implements OnModuleInit {
  constructor(
    @Inject(FIXFLOW_STORE) private readonly store: FixFlowStore,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const seedOnBoot = this.configService.get<string>('SEED_ON_BOOT', 'true');
    if (seedOnBoot === 'true') {
      const existingUsers = await this.store.listUsers();
      if (existingUsers.length === 0) {
        await this.seedDemoData();
      }
    }
  }

  async resetAndSeed() {
    await this.store.clearAll();
    return this.seedDemoData();
  }

  async seedDemoData() {
    return this.store.withLock(async () => {
      const passwordHash = await bcrypt.hash(DEMO_ACCOUNTS_PASSWORD, 10);

      // 1. Seed 4 required categories
      const electrical = await this.store.createCategory({
        name: 'Electrical',
        description:
          'Power outlets, circuit breakers, lighting fixtures, and wiring faults',
        active: true,
      });
      const plumbing = await this.store.createCategory({
        name: 'Plumbing',
        description:
          'Water leaks, clogged drains, restroom fixtures, and pipe repairs',
        active: true,
      });
      const itSupport = await this.store.createCategory({
        name: 'IT Support',
        description:
          'Classroom projectors, smartboards, Wi-Fi access points, and lab PCs',
        active: true,
      });
      const furniture = await this.store.createCategory({
        name: 'Furniture',
        description:
          'Broken desks, chairs, whiteboards, doors, and lecture hall seating',
        active: true,
      });

      // 2. Seed users: 2 requesters, 3 technicians, 1 dispatcher
      const requester1 = await this.store.createUser({
        fullName: 'Ayesha Khan',
        email: 'ayesha.requester@air.edu.pk',
        passwordHash,
        role: Role.REQUESTER,
        supportedCategoryIds: [],
      });
      const requester2 = await this.store.createUser({
        fullName: 'Bilal Ahmed',
        email: 'bilal.requester@air.edu.pk',
        passwordHash,
        role: Role.REQUESTER,
        supportedCategoryIds: [],
      });

      const tech1 = await this.store.createUser({
        fullName: 'Usman Tariq',
        email: 'usman.tech@air.edu.pk',
        passwordHash,
        role: Role.TECHNICIAN,
        supportedCategoryIds: [electrical.id, itSupport.id],
      });
      const tech2 = await this.store.createUser({
        fullName: 'Hamza Raza',
        email: 'hamza.tech@air.edu.pk',
        passwordHash,
        role: Role.TECHNICIAN,
        supportedCategoryIds: [plumbing.id, furniture.id],
      });
      const tech3 = await this.store.createUser({
        fullName: 'Saad Mahmood',
        email: 'saad.tech@air.edu.pk',
        passwordHash,
        role: Role.TECHNICIAN,
        supportedCategoryIds: [itSupport.id, furniture.id],
      });

      const dispatcher = await this.store.createUser({
        fullName: 'Zainab Malik',
        email: 'zainab.dispatcher@air.edu.pk',
        passwordHash,
        role: Role.DISPATCHER,
        supportedCategoryIds: [],
      });

      // 3. Seed representative requests across workflow stages
      const req1 = await this.store.createRequest({
        title: 'Projector flickering in Lecture Hall 2',
        description:
          'The ceiling-mounted HDMI projector flickers every few minutes during lectures.',
        categoryId: itSupport.id,
        building: 'Academic Block A',
        room: 'LH-202',
        priority: RequestPriority.HIGH,
        status: RequestStatus.OPEN,
        requesterId: requester1.id,
        assignedTechnicianId: null,
        completedByTechnicianId: null,
        resolutionNote: null,
      });
      await this.store.addHistoryEntry({
        requestId: req1.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: requester1.id,
        note: 'Request created',
      });

      const req2 = await this.store.createRequest({
        title: 'Leaking pipe under sink in Lab 3',
        description:
          'Steady water drip from the supply valve under the washbasin near the entrance.',
        categoryId: plumbing.id,
        building: 'Engineering Block B',
        room: 'B-103',
        priority: RequestPriority.MEDIUM,
        status: RequestStatus.ASSIGNED,
        requesterId: requester2.id,
        assignedTechnicianId: tech2.id,
        completedByTechnicianId: null,
        resolutionNote: null,
      });
      await this.store.addHistoryEntry({
        requestId: req2.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: requester2.id,
        note: 'Request created',
      });
      await this.store.createAssignment({
        requestId: req2.id,
        technicianId: tech2.id,
        assignedById: dispatcher.id,
        active: true,
      });
      await this.store.addHistoryEntry({
        requestId: req2.id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.ASSIGNED,
        actorId: dispatcher.id,
        note: `Assigned to technician #${tech2.id} (${tech2.fullName})`,
      });

      const req3 = await this.store.createRequest({
        title: 'Faulty circuit breaker in Computer Lab 1',
        description:
          'Row 3 power sockets trip whenever more than six workstations are powered on.',
        categoryId: electrical.id,
        building: 'CS Block C',
        room: 'C-301',
        priority: RequestPriority.HIGH,
        status: RequestStatus.CLOSED,
        requesterId: requester1.id,
        assignedTechnicianId: tech1.id,
        completedByTechnicianId: tech1.id,
        resolutionNote:
          'Replaced faulty 20A MCB breaker and load-tested all row 3 power outlets.',
      });
      await this.store.addHistoryEntry({
        requestId: req3.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: requester1.id,
        note: 'Request created',
      });
      await this.store.createAssignment({
        requestId: req3.id,
        technicianId: tech1.id,
        assignedById: dispatcher.id,
        active: true,
      });
      await this.store.addHistoryEntry({
        requestId: req3.id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.ASSIGNED,
        actorId: dispatcher.id,
        note: `Assigned to technician #${tech1.id} (${tech1.fullName})`,
      });
      await this.store.addHistoryEntry({
        requestId: req3.id,
        oldStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.IN_PROGRESS,
        actorId: tech1.id,
        note: 'Work started by technician',
      });
      await this.store.addHistoryEntry({
        requestId: req3.id,
        oldStatus: RequestStatus.IN_PROGRESS,
        newStatus: RequestStatus.RESOLVED,
        actorId: tech1.id,
        note: 'Replaced faulty 20A MCB breaker and load-tested all row 3 power outlets.',
      });
      await this.store.addHistoryEntry({
        requestId: req3.id,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.CLOSED,
        actorId: requester1.id,
        note: 'Completion confirmed by requester',
      });
      await this.store.createFeedback({
        requestId: req3.id,
        requesterId: requester1.id,
        technicianId: tech1.id,
        rating: 5,
        comment: 'Quick diagnosis and clean repair.',
      });

      return {
        categories: [electrical, plumbing, itSupport, furniture],
        users: {
          requesters: [requester1.email, requester2.email],
          technicians: [tech1.email, tech2.email, tech3.email],
          dispatcher: dispatcher.email,
        },
        requestsCount: 3,
      };
    });
  }
}
