import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { TypeOrmFixFlowStore } from '../database/typeorm-fixflow.store';
import { FIXFLOW_STORE } from './storage.tokens';

@Module({
  imports: [DatabaseModule],
  providers: [
    {
      provide: FIXFLOW_STORE,
      useClass: TypeOrmFixFlowStore,
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
