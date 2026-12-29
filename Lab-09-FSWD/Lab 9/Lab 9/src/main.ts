import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function createApp() {
  const app = await NestFactory.create(AppModule, { logger: process.env.FLOW_LOG === 'off' ? false : ['error', 'warn', 'log'] });
  app.setGlobalPrefix('api');
  app.enableCors({ exposedHeaders: ['X-Request-Id', 'X-Response-Time', 'X-Request-Flow'] });
  return app;
}

// start the server only when run directly (tests import createApp instead)
if (require.main === module) {
  createApp().then(async (app) => {
    const port = Number(process.env.PORT) || 3009;
    await app.listen(port);
    console.log(`Kaarigar Lab 9 API on http://localhost:${port}/api  (each request prints its stages below)\n`);
  });
}
