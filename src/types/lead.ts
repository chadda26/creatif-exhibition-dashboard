export type WhatsAppStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed';

export const WHATSAPP_STATUSES: readonly WhatsAppStatus[] = [
  'pending',
  'sent',
  'delivered',
  'read',
  'failed',
] as const;

export interface VisitorLead {
  id: string;
  visitorName: string;
  visitorDetails: string | null;
  mobileNumber: string;
  companyName: string;
  consentGiven: boolean;
  whatsappStatus: WhatsAppStatus;
  whatsappMessageId: string | null;
  whatsappError: string | null;
  createdAt: string;
  whatsappSentAt: string | null;
  whatsappDeliveredAt: string | null;
}

export interface NewVisitorLeadInput {
  visitorName: string;
  visitorDetails?: string | null;
  mobileNumber: string;
  companyName: string;
  consentGiven: boolean;
}

export interface LeadQueryParams {
  search: string;
  status: WhatsAppStatus | 'all';
  consentFilter: 'all' | 'consented';
  dateRange: 'all' | 'today' | '7d' | '30d';
  page: number;
  pageSize: number;
}

export interface LeadStats {
  total: number;
  pending: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  todayCount: number;
  deliveryRate: number;
  readRate: number;
}

export interface SendBrochureResponse {
  ok: boolean;
  leadId: string;
  status?: WhatsAppStatus;
  messageId?: string | null;
  error?: string;
  code?: string;
  details?: string;
}
