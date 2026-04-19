import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { IReportGenerator, ReportMetadata } from '@report-platform/plugin-system';
import type { ReportTypeDto } from '@report-platform/contracts';

@Injectable()
export class PluginRegistryService implements OnModuleInit {
  private readonly logger = new Logger(PluginRegistryService.name);
  private readonly plugins = new Map<string, IReportGenerator>();

  onModuleInit(): void {
    this.logger.log(`Plugin registry initialized with ${this.plugins.size} plugin(s)`);
  }

  register(plugin: IReportGenerator): void {
    const name = plugin.metadata.name;
    if (this.plugins.has(name)) {
      throw new Error(`Plugin "${name}" is already registered`);
    }
    this.plugins.set(name, plugin);
    this.logger.log(`Registered plugin: ${name}`);
  }

  getPlugin(name: string): IReportGenerator | undefined {
    return this.plugins.get(name);
  }

  getAllMetadata(): ReportTypeDto[] {
    return Array.from(this.plugins.values()).map((plugin) =>
      this.metadataToDto(plugin.metadata),
    );
  }

  private metadataToDto(meta: ReportMetadata): ReportTypeDto {
    return {
      name: meta.name,
      displayName: meta.displayName,
      description: meta.description,
      formats: meta.formats,
      dataSources: meta.dataSources,
      parametersSchema: meta.parametersSchema,
      estimatedDurationMs: meta.estimatedDurationMs,
      tags: meta.tags,
    };
  }
}

