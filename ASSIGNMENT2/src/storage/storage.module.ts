import { Module } from '@nestjs/common';
import { InMemoryFixFlowStore } from './in-memory-fixflow.store';
import { FIXFLOW_STORE } from './storage.tokens';

@Module({
  providers: [
    {
      provide: FIXFLOW_STORE,
      useClass: InMemoryFixFlowStore,
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
