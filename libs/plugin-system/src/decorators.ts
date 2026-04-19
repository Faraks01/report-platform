import 'reflect-metadata';
import type { ReportMetadata } from './interfaces';

export const REPORT_PLUGIN_METADATA_KEY = Symbol('report-platform:plugin-metadata');

/**
 * Decorator that marks a class as a report plugin and attaches metadata.
 * The PluginRegistry scans for classes with this metadata at startup.
 */
export function ReportPlugin(metadata: ReportMetadata): ClassDecorator {
  return (target: object) => {
    Reflect.defineMetadata(REPORT_PLUGIN_METADATA_KEY, metadata, target);
  };
}

export function getReportPluginMetadata(target: unknown): ReportMetadata | undefined {
  return Reflect.getMetadata(REPORT_PLUGIN_METADATA_KEY, target as object);
}

export function isReportPlugin(target: unknown): boolean {
  return Reflect.hasMetadata(REPORT_PLUGIN_METADATA_KEY, target as object);
}
