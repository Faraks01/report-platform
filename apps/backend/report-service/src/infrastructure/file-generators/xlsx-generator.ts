import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { IFileGenerator, ReportData } from '@report-platform/plugin-system';
import type { ReportFormat } from '@report-platform/contracts';

@Injectable()
export class XlsxGenerator implements IFileGenerator {
  readonly format = 'xlsx' as const;

  async generate(data: ReportData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Report Platform';
    workbook.created = data.generatedAt;

    for (const sheet of data.sheets) {
      const worksheet = workbook.addWorksheet(sheet.name);

      worksheet.addRow(sheet.headers);
      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1890FF' } };
      headerRow.commit();

      sheet.headers.forEach((_, i) => {
        worksheet.getColumn(i + 1).width = 18;
      });

      for (const row of sheet.rows) {
        const values = sheet.headers.map((h) => {
          const key = h.toLowerCase().replace(/\s+/g, '_');
          return (row[key] ?? row[h] ?? '') as ExcelJS.CellValue;
        });
        worksheet.addRow(values);
      }

      for (let i = 2; i <= sheet.rows.length + 1; i++) {
        if (i % 2 === 0) {
          worksheet.getRow(i).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF5F5F5' },
          };
          worksheet.getRow(i).commit();
        }
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  supports(format: ReportFormat): boolean {
    return format === 'xlsx';
  }
}
