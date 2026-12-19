import type { VisitorLead } from '../types/lead';
import { formatPhoneDisplay } from './phone';

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

function sanitizeTextCell(value: string): string {
  const clean = value.replace(/\r?\n/g, ' ').trim();
  const safe = FORMULA_TRIGGER.test(clean) ? `'${clean}` : clean;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Formats mobile numbers (Indian +91 and international E.164) as an Excel text literal (`="+..."`)
 * so Excel neither converts long numbers into scientific notation nor drops the leading `+`.
 */
function formatPhoneCellForExcel(phone: string): string {
  const formatted = formatPhoneDisplay(phone);
  const escaped = formatted.replace(/"/g, '""');
  return `"=""${escaped}"""`;
}

function formatDateTimeForExcel(iso: string | null): string {
  if (!iso) return '""';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return sanitizeTextCell(iso);
  const formatted = date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return sanitizeTextCell(`${formatted} IST`);
}

export function generateLeadsCsv(leads: VisitorLead[]): string {
  const headers = [
    'Lead ID',
    'Visitor Name',
    'Visitor Details / Requirements',
    'Mobile Number',
    'Company Name',
    'WhatsApp Consent',
    'WhatsApp Status',
    'WaBotick Message ID',
    'WhatsApp Sent At (IST)',
    'WhatsApp Delivered At (IST)',
    'Registered At (IST)',
    'Last Error',
  ];

  const rows = leads.map((lead) => [
    sanitizeTextCell(lead.id),
    sanitizeTextCell(lead.visitorName),
    sanitizeTextCell(lead.visitorDetails ?? ''),
    formatPhoneCellForExcel(lead.mobileNumber),
    sanitizeTextCell(lead.companyName),
    sanitizeTextCell(lead.consentGiven ? 'Yes' : 'No'),
    sanitizeTextCell(lead.whatsappStatus.toUpperCase()),
    sanitizeTextCell(lead.whatsappMessageId ?? ''),
    formatDateTimeForExcel(lead.whatsappSentAt),
    formatDateTimeForExcel(lead.whatsappDeliveredAt),
    formatDateTimeForExcel(lead.createdAt),
    sanitizeTextCell(lead.whatsappError ?? ''),
  ]);

  const lines = [headers.map(sanitizeTextCell).join(','), ...rows.map((r) => r.join(','))];
  // Prepend UTF-8 BOM so Microsoft Excel properly detects UTF-8 encoding
  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadLeadsCsv(leads: VisitorLead[], filenamePrefix = 'creatif-visitor-leads'): void {
  const csv = generateLeadsCsv(leads);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
