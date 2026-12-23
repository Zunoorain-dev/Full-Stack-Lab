import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { RequestStatus } from '../../common/enums';
import { ServiceRequestEntity } from './service-request.entity';

@Entity('status_history')
export class StatusHistoryEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer' })
  requestId!: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request?: ServiceRequestEntity;

  @Column({ type: 'varchar', length: 20, nullable: true })
  oldStatus!: RequestStatus | null;

  @Column({ type: 'varchar', length: 20 })
  newStatus!: RequestStatus;

  @Column({ type: 'integer' })
  actorId!: number;

  @CreateDateColumn()
  timestamp!: Date;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  note!: string | null;
}
