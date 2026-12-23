import { Test } from '@nestjs/testing';
import { AppModule } from './app.module';
import { CategoriesService } from './categories/categories.service';
import { Role } from './common/enums';
import { CategoryRecord, FixFlowStore } from './storage/storage.interface';
import { FIXFLOW_STORE } from './storage/storage.tokens';

/**
 * Minimal fake FixFlowStore implementation demonstrating that FIXFLOW_STORE
 * can be swapped via NestJS DI token override without editing any business-service code.
 */
class FakeLoggingStore implements FixFlowStore {
  private readonly categories: CategoryRecord[] = [
    {
      id: 99,
      name: 'Fake HVAC',
      description: 'Injected via FakeLoggingStore custom provider override',
      active: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  ];

  async withLock<T>(fn: () => Promise<T> | T): Promise<T> {
    return fn();
  }
  async findUserById() {
    return undefined;
  }
  async findUserByEmail() {
    return undefined;
  }
  async listUsers() {
    return [
      {
        id: 99,
        fullName: 'Fake Dispatcher',
        email: 'fake@air.edu.pk',
        passwordHash: 'not-used',
        role: Role.DISPATCHER,
        supportedCategoryIds: [],
        createdAt: new Date(),
      },
    ];
  }
  async createUser(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async findCategoryById(id: number) {
    return this.categories.find((c) => c.id === id);
  }
  async findCategoryByName(name: string) {
    return this.categories.find(
      (c) => c.name.toLowerCase() === name.trim().toLowerCase(),
    );
  }
  async listCategories(onlyActive = false) {
    console.log(`[FakeLoggingStore] listCategories(onlyActive=${onlyActive})`);
    return onlyActive
      ? this.categories.filter((c) => c.active)
      : [...this.categories];
  }
  async createCategory(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async updateCategory() {
    return undefined;
  }
  async findRequestById() {
    return undefined;
  }
  async listRequests() {
    return [];
  }
  async createRequest(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async updateRequest() {
    return undefined;
  }
  async findActiveAssignmentByRequestId() {
    return undefined;
  }
  async createAssignment(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async deactivateAssignmentsForRequest() {}
  async listHistoryByRequestId() {
    return [];
  }
  async addHistoryEntry(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async findFeedbackByRequestId() {
    return undefined;
  }
  async listFeedback() {
    return [];
  }
  async createFeedback(): Promise<never> {
    throw new Error('Not implemented in FakeLoggingStore');
  }
  async clearAll() {}
}

async function runDemo() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(FIXFLOW_STORE)
    .useValue(new FakeLoggingStore())
    .compile();

  const categoriesService = moduleRef.get(CategoriesService);
  const categories = await categoriesService.listActive();

  console.log('Categories returned by CategoriesService with FakeLoggingStore:');
  console.log(JSON.stringify(categories, null, 2));

  await moduleRef.close();
}

runDemo().catch((err) => {
  console.error(err);
  process.exit(1);
});
