"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REPORT_PLUGIN_METADATA_KEY = void 0;
exports.ReportPlugin = ReportPlugin;
exports.getReportPluginMetadata = getReportPluginMetadata;
exports.isReportPlugin = isReportPlugin;
require("reflect-metadata");
exports.REPORT_PLUGIN_METADATA_KEY = Symbol('report-platform:plugin-metadata');
/**
 * Decorator that marks a class as a report plugin and attaches metadata.
 * The PluginRegistry scans for classes with this metadata at startup.
 */
function ReportPlugin(metadata) {
    return (target) => {
        Reflect.defineMetadata(exports.REPORT_PLUGIN_METADATA_KEY, metadata, target);
    };
}
function getReportPluginMetadata(target) {
    return Reflect.getMetadata(exports.REPORT_PLUGIN_METADATA_KEY, target);
}
function isReportPlugin(target) {
    return Reflect.hasMetadata(exports.REPORT_PLUGIN_METADATA_KEY, target);
}
//# sourceMappingURL=decorators.js.map