import { useState, useRef } from 'react';
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import api from '@/lib/api';

interface LeadImportData {
  clientName: string;
  contactName?: string;
  email?: string;
  phone?: string;
  country?: string;
  leadSource: string;
  domain: string;
  estimatedValue?: number;
  leadReceivedDate?: string;
  notes?: string;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

export const ImportLeadsDialog = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [parsedData, setParsedData] = useState<LeadImportData[]>([]);
  const [importProgress, setImportProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const requiredFields = [
    'clientName',
    'leadSource',
    'domain'
  ];

  const sampleData = [
    {
      clientName: 'ABC Corporation',
      contactName: 'John Smith',
      email: 'john@abc.com',
      phone: '+1-555-0123',
      country: 'United States',
      leadSource: 'website',
      domain: 'sisgain.com',
      estimatedValue: 50000,
      leadReceivedDate: '2024-01-15',
      notes: ' Interested in our premium package, prefers email communication'
    },
    {
      clientName: 'XYZ Ltd',
      contactName: 'Jane Doe',
      phone: '+44-20-7123-4567',
      country: 'United Kingdom',
      leadSource: 'referral',
      domain: 'sisgain.ae',
      estimatedValue: 75000,
      leadReceivedDate: '2024-01-20',
      notes: ' Referred by existing client, prefers phone communication'
    }
  ];

  const downloadSampleFile = () => {
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();

    // Set column widths
    const colWidths = [
      { wch: 20 }, // clientName
      { wch: 15 }, // contactName
      { wch: 25 }, // email (optional)
      { wch: 15 }, // phone (optional - either email or phone required)
      { wch: 15 }, // country
      { wch: 12 }, // leadSource
      { wch: 15 }, // domain
      { wch: 15 }, // estimatedValue
      { wch: 15 }, // leadReceivedDate
      { wch: 35 }, // notes (Lead Description)
    ];
    ws['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, 'sample_leads_import.xlsx');

    toast.success('Sample file downloaded successfully');
  };

  const validateLeadData = (data: any, rowIndex: number): ValidationError[] => {
    const errors: ValidationError[] = [];

    // Check required fields
    requiredFields.forEach(field => {
      if (!data[field] || String(data[field]).trim() === '') {
        errors.push({
          row: rowIndex + 2, // +2 because Excel rows start at 1 and we skip header
          field,
          message: `${field} is required`
        });
      }
    });

    // Check that either email or phone is provided
    const hasEmail = data.email && String(data.email).trim() !== '';
    const hasPhone = data.phone && String(data.phone).trim() !== '';

    if (!hasEmail && !hasPhone) {
      errors.push({
        row: rowIndex + 2,
        field: 'email/phone',
        message: 'Either email or phone must be provided'
      });
    }

    // Validate email format if provided
    if (data.email && String(data.email).trim() !== '') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(String(data.email).trim())) {
        errors.push({
          row: rowIndex + 2,
          field: 'email',
          message: 'Invalid email format'
        });
      }
    }

    // Validate estimated value
    if (data.estimatedValue !== undefined && data.estimatedValue !== '') {
      const value = Number(data.estimatedValue);
      if (isNaN(value) || value < 0) {
        errors.push({
          row: rowIndex + 2,
          field: 'estimatedValue',
          message: 'Estimated value must be a positive number'
        });
      }
    }

    // Validate lead source
    const validSources = ['website', 'referral', 'cold_call', 'linkedin', 'email_marketing', 'trade_show', 'social_media','whatsapp', 'event', 'other'];
    if (data.leadSource && !validSources.includes(String(data.leadSource).toLowerCase())) {
      errors.push({
        row: rowIndex + 2,
        field: 'leadSource',
        message: `Lead source must be one of: ${validSources.join(', ')}`
      });
    }

    // Validate domain format (basic check for domain-like format)
    if (data.domain) {
      const domainRegex = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (!domainRegex.test(String(data.domain).trim())) {
        errors.push({
          row: rowIndex + 2,
          field: 'domain',
          message: 'Domain must be in format: example.com'
        });
      }
    }

    return errors;
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Please select a valid Excel file (.xlsx or .xls)');
      return;
    }

    setIsUploading(true);
    setValidationErrors([]);
    setParsedData([]);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];

      // Convert to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        toast.error('The Excel file appears to be empty');
        return;
      }

      // Validate data
      const allErrors: ValidationError[] = [];
      const validData: LeadImportData[] = [];

      jsonData.forEach((row: any, index: number) => {
        const errors = validateLeadData(row, index);
        allErrors.push(...errors);

        if (errors.length === 0) {
          // Parse lead received date - handle various formats
          let leadReceivedDate: string | undefined = undefined;
          if (row.leadReceivedDate) {
            const dateValue = row.leadReceivedDate;
            try {
              // Handle Excel date serial numbers
              if (typeof dateValue === 'number') {
                // Excel date serial number (days since Jan 1, 1900)
                const excelEpoch = new Date(1899, 11, 30);
                const date = new Date(excelEpoch.getTime() + dateValue * 24 * 60 * 60 * 1000);
                leadReceivedDate = date.toISOString().split('T')[0];
              } else if (dateValue instanceof Date) {
                // Already a Date object
                leadReceivedDate = dateValue.toISOString().split('T')[0];
              } else {
                // String date - try to parse
                const dateStr = String(dateValue).trim();
                if (dateStr) {
                  const parsedDate = new Date(dateStr);
                  if (!isNaN(parsedDate.getTime())) {
                    leadReceivedDate = parsedDate.toISOString().split('T')[0];
                  }
                }
              }
            } catch (error) {
              console.warn(`Failed to parse date for row ${index + 2}: ${dateValue}`, error);
            }
          }

          // Transform data to match our interface
          validData.push({
            clientName: String(row.clientName || '').trim(),
            contactName: row.contactName ? String(row.contactName).trim() : undefined,
            email: row.email ? String(row.email).trim() : undefined,
            phone: row.phone ? String(row.phone).trim() : undefined,
            country: row.country ? String(row.country).trim() : undefined,
            leadSource: String(row.leadSource || '').trim().toLowerCase(),
            domain: String(row.domain || '').trim(),
            estimatedValue: row.estimatedValue ? Number(row.estimatedValue) : undefined,
            leadReceivedDate: leadReceivedDate,
            notes: row.notes ? String(row.notes).trim() : undefined,
          });
        }
      });

      setValidationErrors(allErrors);
      setParsedData(validData);

      if (allErrors.length > 0) {
        toast.error(`Found ${allErrors.length} validation errors. Please fix them before importing.`);
      } else {
        toast.success(`Successfully parsed ${validData.length} leads. Ready to import.`);
      }

    } catch (error) {
      console.error('Error parsing Excel file:', error);
      toast.error('Error reading the Excel file. Please check the format.');
    } finally {
      setIsUploading(false);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleImport = async () => {
    if (parsedData.length === 0) {
      toast.error('No valid data to import');
      return;
    }

    if (validationErrors.length > 0) {
      toast.error('Please fix validation errors before importing');
      return;
    }

    setImportProgress(0);

    try {
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

      for (let i = 0; i < parsedData.length; i++) {
        const lead = parsedData[i];

        // Handle domain - check if it exists, create if not
        let domainId = null;
        try {
          // First try to find existing domain
          const domainsResponse = await api.getDomains();
          const domainsData = domainsResponse.success && Array.isArray(domainsResponse.data) 
            ? domainsResponse.data 
            : [];
          const existingDomain = domainsData.find((d: any) => 
            d.name?.toLowerCase() === lead.domain.toLowerCase() || 
            d.name === lead.domain
          );

          if (existingDomain) {
            // Handle both _id and id formats
            domainId = existingDomain._id || existingDomain.id;
          } else {
            // Create new domain
            const domainResponse = await api.createDomain({
              name: lead.domain,
              displayName: lead.domain,
              color: 'indigo'
            });
            if (domainResponse.success) {
              // Handle both _id and id formats
              domainId = domainResponse.data._id || domainResponse.data.id;
              console.log(`Created new domain: ${lead.domain}`);
            }
          }
        } catch (error: any) {
          console.error(`Failed to handle domain ${lead.domain}:`, error);
          toast.error(`Failed to process domain "${lead.domain}" for lead "${lead.clientName}". Skipping this lead.`);
          continue; // Skip this lead entirely
        }

        if (!domainId) {
          console.error(`No domain ID found for domain: ${lead.domain}`);
          toast.error(`Skipping lead "${lead.clientName}" - no valid domain found`);
          continue; // Skip this lead
        }

        const payload = {
          clientName: lead.clientName,
          contactName: lead.contactName,
          email: lead.email,
          phone: lead.phone,
          country: lead.country,
          leadSource: lead.leadSource,
          domain: domainId,
          status: 'new',
          estimatedValue: lead.estimatedValue || 0,
          leadReceivedDate: lead.leadReceivedDate ? new Date(lead.leadReceivedDate).toISOString() : undefined,
          notes: lead.notes,
          assignedTo: currentUser?._id || currentUser?.id,
        };

        await api.createLead(payload);

        setImportProgress(((i + 1) / parsedData.length) * 100);
      }

      toast.success(`Successfully imported ${parsedData.length} leads!`);
      setIsOpen(false);
      setParsedData([]);
      setValidationErrors([]);

      // Trigger a refresh of the leads list
      window.location.reload();

    } catch (error: any) {
      console.error('Import error:', error);
      toast.error(error.message || 'Failed to import leads');
    } finally {
      setImportProgress(0);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="h-4 w-4 mr-2" />
          Import Leads
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Leads from Excel</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Sample File Section */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">📋 Required Format</h3>
            <p className="text-sm text-blue-800 mb-3">
              Download the sample Excel file to see the required format and field names.
              The "notes" column should contain the Lead Description.
              The "leadReceivedDate" column should be in YYYY-MM-DD format (e.g., 2024-01-15) or any standard date format.
            </p>
            <Button onClick={downloadSampleFile} variant="outline" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Download Sample File
            </Button>
          </div>

          {/* Required Fields */}
          <div>
            <h3 className="font-semibold mb-2">Required Fields:</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              {requiredFields.map(field => (
                <Badge key={field} variant="secondary">
                  {field}
                </Badge>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              <strong>Note:</strong> Either email or phone must be provided for each lead.
            </p>
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Select Excel File:</label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              disabled={isUploading}
            />
            {isUploading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                Processing file...
              </div>
            )}
          </div>

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="font-semibold mb-2">Validation Errors Found:</div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {validationErrors.slice(0, 10).map((error, index) => (
                    <div key={index} className="text-sm">
                      Row {error.row}: {error.field} - {error.message}
                    </div>
                  ))}
                  {validationErrors.length > 10 && (
                    <div className="text-sm text-muted-foreground">
                      ... and {validationErrors.length - 10} more errors
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Success Preview */}
          {parsedData.length > 0 && validationErrors.length === 0 && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="font-semibold mb-2">
                  ✅ Ready to Import: {parsedData.length} leads validated successfully
                </div>
                <div className="text-sm">
                  Preview: {parsedData.slice(0, 3).map((lead, index) => (
                    <div key={index} className="truncate">
                      • {lead.clientName} ({lead.email})
                    </div>
                  ))}
                  {parsedData.length > 3 && (
                    <div className="text-muted-foreground">
                      ... and {parsedData.length - 3} more leads
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Import Progress */}
          {importProgress > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Importing leads...</span>
                <span>{Math.round(importProgress)}%</span>
              </div>
              <Progress value={importProgress} className="h-2" />
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              disabled={parsedData.length === 0 || validationErrors.length > 0 || importProgress > 0}
            >
              {importProgress > 0 ? 'Importing...' : `Import ${parsedData.length} Leads`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};





