import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DEMO_ACCOUNTS_PASSWORD, SeedService } from './seed/seed.service';

async function bootstrapSeed() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });
  try {
    const seedService = app.get(SeedService);
    const summary = await seedService.resetAndSeed();
    console.log('FixFlow seed completed successfully:');
    console.log(JSON.stringify(summary, null, 2));
    console.log(
      `Demo account password for all seeded users: ${DEMO_ACCOUNTS_PASSWORD}`,
    );
  } finally {
    await app.close();
  }
}

bootstrapSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
