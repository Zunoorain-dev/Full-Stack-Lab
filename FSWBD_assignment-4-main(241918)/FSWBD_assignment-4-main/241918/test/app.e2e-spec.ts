import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { CategoriesService } from '../src/categories/categories.service';
import { RequestPriority, RequestStatus, Role } from '../src/common/enums';
import {
  DEMO_ACCOUNTS_PASSWORD,
  SeedService,
} from '../src/seed/seed.service';
import { FixFlowStore } from '../src/storage/storage.interface';
import { FIXFLOW_STORE } from '../src/storage/storage.tokens';

describe('FixFlow API (e2e) - Full Acceptance Suite', () => {
  let app: INestApplication;
  let seedService: SeedService;
  let store: FixFlowStore;
  let jwtService: JwtService;

  let requester1Token: string;
  let requester2Token: string;
  let tech1Token: string;
  let tech2Token: string;
  let tech3Token: string;
  let dispatcherToken: string;

  async function loginAs(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: DEMO_ACCOUNTS_PASSWORD })
      .expect(200);
    return res.body.data.accessToken;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret-key';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.SEED_ON_BOOT = 'false';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    seedService = app.get(SeedService);
    store = app.get<FixFlowStore>(FIXFLOW_STORE);
    jwtService = app.get(JwtService);
  });

  beforeEach(async () => {
    await seedService.resetAndSeed();
    requester1Token = await loginAs('ayesha.requester@air.edu.pk');
    requester2Token = await loginAs('bilal.requester@air.edu.pk');
    tech1Token = await loginAs('usman.tech@air.edu.pk');
    tech2Token = await loginAs('hamza.tech@air.edu.pk');
    tech3Token = await loginAs('saad.tech@air.edu.pk');
    dispatcherToken = await loginAs('zainab.dispatcher@air.edu.pk');
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves dispatcher-only category management and eligible technician choices', async () => {
    await request(app.getHttpServer()).get('/api/categories/all')
      .set('Authorization', 'Bearer ' + requester1Token).expect(403);
    const all = await request(app.getHttpServer()).get('/api/categories/all')
      .set('Authorization', 'Bearer ' + dispatcherToken).expect(200);
    expect(all.body.data.length).toBe(4);
    const created = await request(app.getHttpServer()).post('/api/requests')
      .set('Authorization', 'Bearer ' + requester1Token).send({
        title: 'Testing an electrical request', description: 'Testing technician availability and skill matching.',
        categoryId: 1, building: 'Block A', room: '101', priority: 'MEDIUM'
      }).expect(201);
    const route = '/api/requests/' + created.body.data.id + '/eligible-technicians';
    await request(app.getHttpServer()).get(route)
      .set('Authorization', 'Bearer ' + requester1Token).expect(403);
    const eligible = await request(app.getHttpServer()).get(route)
      .set('Authorization', 'Bearer ' + dispatcherToken).expect(200);
    expect(eligible.body.data.map((u: any) => u.fullName)).toContain('Usman Tariq');
    expect(eligible.body.data.every((u: any) => u.currentWorkload < 3 && !u.passwordHash)).toBe(true);
  });

  describe('1. Registration, Login, and Access Control', () => {
    it('registers a requester, normalizes email, rejects duplicate/weak password/role escalation', async () => {
      const regRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: '  Sara Ali  ',
          email: '  Sara.Ali@Air.Edu.Pk ',
          password: 'Password1',
        })
        .expect(201);

      expect(regRes.headers['x-request-id']).toBeDefined();
      expect(regRes.body.success).toBe(true);
      expect(regRes.body.requestId).toBe(regRes.headers['x-request-id']);
      expect(regRes.body.data.user.role).toBe(Role.REQUESTER);
      expect(regRes.body.data.user.email).toBe('sara.ali@air.edu.pk');
      expect(regRes.body.data.user.fullName).toBe('Sara Ali');
      expect(regRes.body.data.user.passwordHash).toBeUndefined();

      // Duplicate normalized email -> 409
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Sara Duplicate',
          email: 'sara.ali@air.edu.pk',
          password: 'Password1',
        })
        .expect(409);

      // Attempted role escalation -> 400
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Hacker User',
          email: 'hacker@air.edu.pk',
          password: 'Password1',
          role: Role.DISPATCHER,
        })
        .expect(400);

      // Incorrect password -> 401
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'sara.ali@air.edu.pk',
          password: 'WrongPassword1',
        })
        .expect(401);
    });

    it('rejects missing, invalid, and expired tokens with 401, and cross-role/cross-owner access with 403', async () => {
      await request(app.getHttpServer()).get('/api/categories').expect(401);

      await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);

      const expiredToken = await jwtService.signAsync(
        {
          sub: 1,
          email: 'ayesha.requester@air.edu.pk',
          role: Role.REQUESTER,
          fullName: 'Ayesha Khan',
        },
        { secret: 'test-secret-key', expiresIn: '-10s' },
      );

      await request(app.getHttpServer())
        .get('/api/categories')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      // Requester cannot create a category -> 403
      await request(app.getHttpServer())
        .post('/api/categories')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          name: 'HVAC',
          description: 'Heating and cooling systems across campus',
        })
        .expect(403);

      // Requester 2 cannot view Requester 1's request (#1) -> 403
      await request(app.getHttpServer())
        .get('/api/requests/1')
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(403);

      // Requester 2 cannot edit Requester 1's request (#1) -> 403
      await request(app.getHttpServer())
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ title: 'Unauthorized edit attempt' })
        .expect(403);
    });
  });

  describe('2. Full Workflow, Feedback, and Dashboards', () => {
    it('completes OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED, submits feedback, and updates dashboards', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: '  Broken lecture hall mic  ',
          description:
            '  Wireless microphone receiver in Hall 4 has no audio output.  ',
          categoryId: 3, // IT Support
          building: 'Block A',
          room: 'LH-4',
          priority: RequestPriority.HIGH,
        })
        .expect(201);

      const reqId = createRes.body.data.id;
      expect(createRes.body.data.status).toBe(RequestStatus.OPEN);
      expect(createRes.body.data.title).toBe('Broken lecture hall mic');

      // Assign to tech3 (supports IT Support)
      const assignRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 5 })
        .expect(200);
      expect(assignRes.body.data.status).toBe(RequestStatus.ASSIGNED);

      // Start work by tech3
      const startRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/start`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .expect(200);
      expect(startRes.body.data.status).toBe(RequestStatus.IN_PROGRESS);

      // Resolve work by tech3
      const resolveRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/resolve`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .send({
          resolutionNote:
            'Replaced receiver battery pack and paired channel 4.',
        })
        .expect(200);
      expect(resolveRes.body.data.status).toBe(RequestStatus.RESOLVED);

      // Close by requester1
      const closeRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/close`)
        .set('Authorization', `Bearer ${requester1Token}`)
        .expect(200);
      expect(closeRes.body.data.status).toBe(RequestStatus.CLOSED);

      // Submit feedback
      const fbRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/feedback`)
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({ rating: 4, comment: 'Worked well after battery swap.' })
        .expect(201);
      expect(fbRes.body.data.technicianId).toBe(5);

      // Duplicate feedback -> 409
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/feedback`)
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({ rating: 5 })
        .expect(409);

      // Verify dispatcher dashboard
      const dashRes = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);

      expect(dashRes.body.data.role).toBe(Role.DISPATCHER);
      const tech3Stats = dashRes.body.data.technicianWorkload.find(
        (t: { technicianId: number }) => t.technicianId === 5,
      );
      expect(tech3Stats.feedbackCount).toBe(1);
      expect(tech3Stats.averageRating).toBe(4);
      expect(tech3Stats.currentWorkload).toBe(0);
    });
  });

  describe('3. Validation, Pipes, and Prohibited Fields', () => {
    it('rejects short descriptions, unknown fields, malformed IDs, invalid enums, and invalid pagination', async () => {
      // Short description -> 400
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Valid title here',
          description: 'Too short',
          categoryId: 1,
          building: 'Block A',
          room: '101',
          priority: RequestPriority.LOW,
        })
        .expect(400);

      // Unknown/prohibited field -> 400
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Valid title here',
          description: 'A sufficiently long description for validation.',
          categoryId: 1,
          building: 'Block A',
          room: '101',
          priority: RequestPriority.LOW,
          status: RequestStatus.CLOSED,
        })
        .expect(400);

      // Malformed IDs -> 400
      await request(app.getHttpServer())
        .get('/api/requests/abc')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/requests/1.5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      // Invalid enum & pagination -> 400
      await request(app.getHttpServer())
        .get('/api/requests?priority=URGENT')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/requests?page=0&limit=51')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      await request(app.getHttpServer())
        .get('/api/requests?limit=2.5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(400);

      // Empty update body -> 400
      await request(app.getHttpServer())
        .patch('/api/requests/1')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({})
        .expect(400);
    });
  });

  describe('4. Limits, State Rules, Reopen, and Feedback Attribution', () => {
    it('enforces 5 active requests per requester, 3 active jobs per technician, and unsupported category rejection', async () => {
      // Requester 1 already has 1 active request (#1 OPEN; #3 is CLOSED)
      // Create 4 more -> total 5 active
      const createdIds: number[] = [];
      for (let i = 0; i < 4; i++) {
        const res = await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: `Active request number ${i + 2}`,
            description:
              'Detailed maintenance issue description for limit testing.',
            categoryId: 1, // Electrical
            building: 'Block C',
            room: `C-${100 + i}`,
            priority: RequestPriority.MEDIUM,
          })
          .expect(201);
        createdIds.push(res.body.data.id);
      }

      // 6th active request -> 409
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Sixth active request should fail',
          description:
            'Detailed maintenance issue description for sixth request.',
          categoryId: 1,
          building: 'Block C',
          room: 'C-199',
          priority: RequestPriority.LOW,
        })
        .expect(409);

      // Assign Electrical request to tech2 (only supports Plumbing & Furniture) -> 400
      await request(app.getHttpServer())
        .post(`/api/requests/${createdIds[0]}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 4 })
        .expect(400);

      // Assign 3 Electrical requests to tech1 (id 3) -> succeeds
      for (let i = 0; i < 3; i++) {
        await request(app.getHttpServer())
          .post(`/api/requests/${createdIds[i]}/assign`)
          .set('Authorization', `Bearer ${dispatcherToken}`)
          .send({ technicianId: 3 })
          .expect(200);
      }

      // 4th concurrent active job for tech1 -> 409
      await request(app.getHttpServer())
        .post(`/api/requests/${createdIds[3]}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(409);
    });

    it('rejects early completion, unassigned tech actions, post-assignment edits, and handles reopen + re-attribution', async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({
          title: 'Broken smartboard in Room 204',
          description:
            'Smartboard touch calibration is completely unresponsive.',
          categoryId: 3, // IT Support (supported by tech1 and tech3)
          building: 'Block A',
          room: 'A-204',
          priority: RequestPriority.MEDIUM,
        })
        .expect(201);
      const reqId = createRes.body.data.id;

      // Early feedback -> 409
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/feedback`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 5 })
        .expect(409);

      // Assign to tech1
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 3 })
        .expect(200);

      // Edit or cancel after assignment -> 409
      await request(app.getHttpServer())
        .patch(`/api/requests/${reqId}`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ title: 'Should fail after assignment' })
        .expect(409);

      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/cancel`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(409);

      // Unassigned tech (tech3) cannot start -> 403
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/start`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .expect(403);

      // Complete before starting -> 409
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Attempted resolve before starting work.' })
        .expect(409);

      // Start & Resolve by tech1
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/start`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/resolve`)
        .set('Authorization', `Bearer ${tech1Token}`)
        .send({ resolutionNote: 'Recalibrated touch drivers on smartboard.' })
        .expect(200);

      // Reopen with reason -> clears assignment, retains history
      const reopenRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/reopen`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ reason: 'Touch calibration drifted again after 5 minutes.' })
        .expect(200);
      expect(reopenRes.body.data.status).toBe(RequestStatus.OPEN);
      expect(reopenRes.body.data.assignedTechnicianId).toBeNull();

      // Reassign to tech3, start, resolve, close, and submit feedback
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/assign`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ technicianId: 5 })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/start`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/resolve`)
        .set('Authorization', `Bearer ${tech3Token}`)
        .send({ resolutionNote: 'Replaced faulty USB touch controller board.' })
        .expect(200);
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/close`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .expect(200);

      const fbRes = await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/feedback`)
        .set('Authorization', `Bearer ${requester2Token}`)
        .send({ rating: 5, comment: 'Final repair fixed the issue.' })
        .expect(201);
      // Attributed to tech3 (5), NOT tech1 (3)
      expect(fbRes.body.data.technicianId).toBe(5);

      const detailsRes = await request(app.getHttpServer())
        .get(`/api/requests/${reqId}`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      expect(detailsRes.body.data.history.length).toBeGreaterThanOrEqual(7);
    });
  });

  describe('5. Search, Filters, Pagination, Category Deactivation, and Concurrency', () => {
    it('supports combined filters, user scoping, and category deactivation without removing history', async () => {
      // Deactivate category 1 (Electrical)
      await request(app.getHttpServer())
        .patch('/api/categories/1')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ active: false })
        .expect(200);

      // New request in deactivated category -> 400
      await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${requester1Token}`)
        .send({
          title: 'Flickering hallway lights',
          description: 'Lights in second floor hallway are flickering.',
          categoryId: 1,
          building: 'Block A',
          room: '2F-Hall',
          priority: RequestPriority.LOW,
        })
        .expect(400);

      // Historical request #3 (Electrical) still visible in search/filter
      const listRes = await request(app.getHttpServer())
        .get('/api/requests?search=breaker&categoryId=1&status=CLOSED&priority=HIGH&page=1&limit=5')
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .expect(200);
      expect(listRes.body.data.items.length).toBe(1);
      expect(listRes.body.data.pagination.totalItems).toBe(1);
    });

    it('prevents competing concurrent creation requests from exceeding the 5-request limit', async () => {
      // Requester 1 has 1 active request (#1). Send 6 concurrent creations; only 4 should succeed (201) and 2 fail (409).
      const attempts = Array.from({ length: 6 }, (_, idx) =>
        request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${requester1Token}`)
          .send({
            title: `Concurrent request #${idx + 1}`,
            description:
              'Testing atomic concurrency lock for active request capacity.',
            categoryId: 3,
            building: 'Block B',
            room: `B-${200 + idx}`,
            priority: RequestPriority.MEDIUM,
          }),
      );

      const results = await Promise.all(attempts);
      const created = results.filter((r) => r.status === 201);
      const conflicted = results.filter((r) => r.status === 409);

      expect(created.length).toBe(4);
      expect(conflicted.length).toBe(2);

      const allRequests = await store.listRequests();
      const requester1Active = allRequests.filter(
        (r) =>
          r.requesterId === 1 &&
          r.status !== RequestStatus.CLOSED &&
          r.status !== RequestStatus.CANCELLED,
      );
      expect(requester1Active.length).toBe(5);
    });
  });

  describe('6. Storage Provider Replacement', () => {
    it('replaces FIXFLOW_STORE with a fake implementation without editing business services', async () => {
      const fakeStore: Partial<FixFlowStore> = {
        listCategories: async () => [
          {
            id: 777,
            name: 'Fake Category',
            description: 'Provided by test fake store',
            active: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      };

      const mod = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(FIXFLOW_STORE)
        .useValue(fakeStore)
        .compile();

      const catService = mod.get(CategoriesService);
      const cats = await catService.listActive();
      expect(cats).toHaveLength(1);
      expect(cats[0].name).toBe('Fake Category');
      await mod.close();
    });
  });
});
