import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { IFileGenerator } from '@report-platform/plugin-system';

@Injectable()
export class FileGeneratorRegistry {
  private readonly logger = new Logger(FileGeneratorRegistry.name);
  private readonly generators = new Map<string, IFileGenerator>();

  register(generator: IFileGenerator): void {
    this.generators.set(generator.format, generator);
    this.logger.log(`Registered file generator for format: ${generator.format}`);
  }

  getGenerator(format: string): IFileGenerator {
    const generator = this.generators.get(format);
    if (!generator) {
      throw new NotFoundException(`No file generator registered for format: ${format}`);
    }
    return generator;
  }

  getSupportedFormats(): string[] {
    return Array.from(this.generators.keys());
  }
}
