import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ServiceRequestEntity } from './service-request.entity';
import { UserEntity } from './user.entity';

@Entity('assignments')
export class AssignmentEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer' })
  requestId!: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request?: ServiceRequestEntity;

  @Column({ type: 'integer' })
  technicianId!: number;

  @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'technicianId' })
  technician?: UserEntity;

  @Column({ type: 'integer' })
  assignedById!: number;

  @CreateDateColumn()
  assignedAt!: Date;

  @Column({ type: 'boolean', default: true })
  active!: boolean;
}
