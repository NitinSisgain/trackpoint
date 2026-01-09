import { Download, FileText, FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';

interface ExportColumn {
  key: string;
  label: string;
  format?: (value: any) => string;
}

interface ExportPanelProps {
  data: any[];
  columns: ExportColumn[];
  filename: string;
  title?: string;
}

export const ExportPanel = ({ data, columns, filename, title = "Export" }: ExportPanelProps) => {
  const formatValue = (value: any, format?: (value: any) => string): string => {
    if (value === null || value === undefined) return '';
    if (format) return format(value);
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value);
    }
    return String(value);
  };

  const exportToCSV = () => {
    try {
      const headers = columns.map(col => col.label);
      const csvContent = [
        headers.join(','),
        ...data.map(row =>
          columns.map(col => {
            const value = formatValue(row[col.key], col.format);
            // Escape quotes and wrap in quotes if contains comma, quote, or newline
            if (value.includes(',') || value.includes('"') || value.includes('\n')) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value;
          }).join(',')
        )
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${filename}.csv`;
      link.click();

      toast.success('CSV exported successfully');
    } catch (error) {
      toast.error('Failed to export CSV');
      console.error('CSV export error:', error);
    }
  };

  const exportToPDF = async () => {
    try {
      // Import jsPDF dynamically to avoid bundling issues
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();

      // Set up the document
      doc.setFontSize(16);
      doc.text(title, 20, 20);

      // Add timestamp
      doc.setFontSize(10);
      doc.text(`Generated on: ${new Date().toLocaleString()}`, 20, 30);

      // Calculate column widths
      const pageWidth = doc.internal.pageSize.width;
      const margin = 20;
      const tableWidth = pageWidth - (margin * 2);
      const colWidth = tableWidth / columns.length;

      // Table headers
      doc.setFontSize(12);
      let yPosition = 50;
      columns.forEach((col, index) => {
        doc.text(col.label, margin + (index * colWidth), yPosition);
      });

      // Draw header line
      doc.line(margin, yPosition + 2, pageWidth - margin, yPosition + 2);
      yPosition += 10;

      // Table data
      doc.setFontSize(8);
      data.forEach((row, rowIndex) => {
        // Check if we need a new page
        if (yPosition > 270) {
          doc.addPage();
          yPosition = 30;

          // Re-add headers on new page
          doc.setFontSize(12);
          columns.forEach((col, index) => {
            doc.text(col.label, margin + (index * colWidth), yPosition);
          });
          doc.line(margin, yPosition + 2, pageWidth - margin, yPosition + 2);
          yPosition += 10;
          doc.setFontSize(8);
        }

        columns.forEach((col, colIndex) => {
          const value = formatValue(row[col.key], col.format);
          // Truncate long text to fit in column
          const truncatedValue = value.length > 15 ? value.substring(0, 15) + '...' : value;
          doc.text(truncatedValue, margin + (colIndex * colWidth), yPosition);
        });

        yPosition += 8;
      });

      // Save the PDF
      doc.save(`${filename}.pdf`);
      toast.success('PDF exported successfully');
    } catch (error) {
      toast.error('Failed to export PDF. Please install required dependencies.');
      console.error('PDF export error:', error);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="h-4 w-4 mr-2" />
          {title}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportToCSV}>
          <FileSpreadsheet className="h-4 w-4 mr-2" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToPDF}>
          <FileText className="h-4 w-4 mr-2" />
          Export as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};





