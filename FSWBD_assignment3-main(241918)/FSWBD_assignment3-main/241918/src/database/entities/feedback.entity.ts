import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ServiceRequestEntity } from './service-request.entity';

@Entity('feedback')
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer', unique: true })
  requestId!: number;

  @OneToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request?: ServiceRequestEntity;

  @Column({ type: 'integer' })
  requesterId!: number;

  @Column({ type: 'integer' })
  technicianId!: number;

  @Column({ type: 'integer' })
  rating!: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comment!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
