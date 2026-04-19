import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import type { IFileStorage } from '../../application/ports/i-file-storage.interface';

@Injectable()
export class LocalFileStorage implements IFileStorage {
  private readonly logger = new Logger(LocalFileStorage.name);
  private readonly storagePath: string;

  constructor(private readonly config: ConfigService) {
    this.storagePath = this.config.get<string>('fileStorage.path', './report_files');
    fs.mkdirSync(this.storagePath, { recursive: true });
    this.logger.log(`File storage initialized at: ${path.resolve(this.storagePath)}`);
  }

  async save(jobId: string, format: string, buffer: Buffer): Promise<string> {
    const filename = `${jobId}.${format}`;
    const filepath = path.join(this.storagePath, filename);
    await fs.promises.writeFile(filepath, buffer);
    this.logger.log(`Saved report file: ${filepath} (${buffer.length} bytes)`);
    return `/api/reports/download/${jobId}`;
  }

  getPath(jobId: string, format: string): string {
    return path.join(this.storagePath, `${jobId}.${format}`);
  }

  async exists(jobId: string, format: string): Promise<boolean> {
    try {
      await fs.promises.access(path.join(this.storagePath, `${jobId}.${format}`));
      return true;
    } catch {
      return false;
    }
  }

  async readFile(jobId: string, format: string): Promise<Buffer> {
    const filepath = path.join(this.storagePath, `${jobId}.${format}`);
    return fs.promises.readFile(filepath);
  }
}
