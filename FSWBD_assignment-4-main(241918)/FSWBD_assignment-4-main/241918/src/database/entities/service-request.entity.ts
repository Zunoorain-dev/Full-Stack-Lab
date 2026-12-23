import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RequestPriority, RequestStatus } from '../../common/enums';
import { CategoryEntity } from './category.entity';
import { UserEntity } from './user.entity';

@Entity('service_requests')
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 100 })
  title!: string;

  @Column({ type: 'varchar', length: 1000 })
  description!: string;

  @Column({ type: 'integer' })
  categoryId!: number;

  @ManyToOne(() => CategoryEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'categoryId' })
  category?: CategoryEntity;

  @Column({ type: 'varchar', length: 80 })
  building!: string;

  @Column({ type: 'varchar', length: 30 })
  room!: string;

  @Column({ type: 'varchar', length: 10 })
  priority!: RequestPriority;

  @Column({ type: 'varchar', length: 20 })
  status!: RequestStatus;

  @Column({ type: 'integer' })
  requesterId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'requesterId' })
  requester?: UserEntity;

  @Column({ type: 'integer', nullable: true })
  assignedTechnicianId!: number | null;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedTechnicianId' })
  assignedTechnician?: UserEntity | null;

  @Column({ type: 'integer', nullable: true })
  completedByTechnicianId!: number | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  resolutionNote!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
