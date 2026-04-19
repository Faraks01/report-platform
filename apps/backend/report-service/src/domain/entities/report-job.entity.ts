import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('report_jobs')
export class ReportJobEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'report_type' })
  reportType!: string;

  @Column()
  title!: string;

  @Column({ type: 'jsonb' })
  parameters!: Record<string, unknown>;

  @Column({ default: 'xlsx' })
  format!: string;

  @Column({ default: 'pending' })
  status!: string;

  @Column({ default: 0 })
  progress!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @Column({ name: 'started_at', nullable: true, type: 'timestamptz' })
  startedAt?: Date;

  @Column({ name: 'completed_at', nullable: true, type: 'timestamptz' })
  completedAt?: Date;

  @Column({ nullable: true, type: 'text' })
  error?: string;

  @Column({ name: 'download_url', nullable: true, type: 'text' })
  downloadUrl?: string;

  @Column({ name: 'file_size_bytes', nullable: true, type: 'int' })
  fileSizeBytes?: number;
}
