import 'reflect-metadata';
import type { ReportMetadata } from './interfaces';
export declare const REPORT_PLUGIN_METADATA_KEY: unique symbol;
/**
 * Decorator that marks a class as a report plugin and attaches metadata.
 * The PluginRegistry scans for classes with this metadata at startup.
 */
export declare function ReportPlugin(metadata: ReportMetadata): ClassDecorator;
export declare function getReportPluginMetadata(target: unknown): ReportMetadata | undefined;
export declare function isReportPlugin(target: unknown): boolean;
//# sourceMappingURL=decorators.d.ts.map