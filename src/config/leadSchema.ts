import type { VisitorLead, WhatsAppStatus } from '../types/lead';
import { WHATSAPP_STATUSES } from '../types/lead';

export const LEAD_COLUMNS = {
  id: 'id',
  visitorName: 'visitor_name',
  visitorDetails: 'visitor_details',
  mobileNumber: 'mobile_number',
  companyName: 'company_name',
  consentGiven: 'consent_given',
  whatsappStatus: 'whatsapp_status',
  whatsappMessageId: 'whatsapp_message_id',
  whatsappError: 'whatsapp_error',
  createdAt: 'created_at',
  whatsappSentAt: 'whatsapp_sent_at',
  whatsappDeliveredAt: 'whatsapp_delivered_at',
} as const;

export const VISITOR_LEADS_SELECT_COLUMNS = [
  LEAD_COLUMNS.id,
  LEAD_COLUMNS.visitorName,
  LEAD_COLUMNS.visitorDetails,
  LEAD_COLUMNS.mobileNumber,
  LEAD_COLUMNS.companyName,
  LEAD_COLUMNS.consentGiven,
  LEAD_COLUMNS.whatsappStatus,
  LEAD_COLUMNS.whatsappMessageId,
  LEAD_COLUMNS.whatsappError,
  LEAD_COLUMNS.createdAt,
  LEAD_COLUMNS.whatsappSentAt,
  LEAD_COLUMNS.whatsappDeliveredAt,
].join(', ');

export function normalizeWhatsAppStatus(value: unknown): WhatsAppStatus {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase() as WhatsAppStatus;
    if (WHATSAPP_STATUSES.includes(lower)) {
      return lower;
    }
  }
  return 'pending';
}

function asStringOrNull(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return null;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return value.trim().toLowerCase() === 'true';
  }
  return false;
}

export function normalizeLeadRow(row: Record<string, unknown>): VisitorLead {
  const cols = LEAD_COLUMNS;
  return {
    id: asStringOrNull(row[cols.id]) ?? '',
    visitorName: asStringOrNull(row[cols.visitorName]) ?? 'Unknown Visitor',
    visitorDetails: asStringOrNull(row[cols.visitorDetails]),
    mobileNumber: asStringOrNull(row[cols.mobileNumber]) ?? '',
    companyName: asStringOrNull(row[cols.companyName]) ?? '—',
    consentGiven: asBoolean(row[cols.consentGiven]),
    whatsappStatus: normalizeWhatsAppStatus(row[cols.whatsappStatus]),
    whatsappMessageId: asStringOrNull(row[cols.whatsappMessageId]),
    whatsappError: asStringOrNull(row[cols.whatsappError]),
    createdAt: asStringOrNull(row[cols.createdAt]) ?? new Date().toISOString(),
    whatsappSentAt: asStringOrNull(row[cols.whatsappSentAt]),
    whatsappDeliveredAt: asStringOrNull(row[cols.whatsappDeliveredAt]),
  };
}
