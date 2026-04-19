export const FILE_STORAGE_TOKEN = Symbol('IFileStorage');

export interface IFileStorage {
  save(jobId: string, format: string, buffer: Buffer): Promise<string>;
  getPath(jobId: string, format: string): string;
  exists(jobId: string, format: string): Promise<boolean>;
  readFile(jobId: string, format: string): Promise<Buffer>;
}
