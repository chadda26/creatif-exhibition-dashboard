import {
  LEAD_COLUMNS,
  normalizeLeadRow,
  VISITOR_LEADS_SELECT_COLUMNS,
} from '../config/leadSchema';
import { supabase, WHATSAPP_PROXY_URL } from '../lib/supabase';
import type {
  LeadQueryParams,
  LeadStats,
  NewVisitorLeadInput,
  SendBrochureResponse,
  VisitorLead,
} from '../types/lead';
import {
  filterWhatsAppEligibleLeads,
  isIndianWhatsAppEligible,
  WHATSAPP_INDIA_ONLY_MESSAGE,
} from '../utils/phone';

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
  return supabase;
}

function getDateCutoffIso(range: LeadQueryParams['dateRange']): string | null {
  if (range === 'all') return null;
  const now = new Date();
  if (range === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return start.toISOString();
  }
  const days = range === '7d' ? 7 : 30;
  const past = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return past.toISOString();
}

export interface PaginatedLeadsResult {
  leads: VisitorLead[];
  totalCount: number;
}

export async function fetchVisitorLeads(params: LeadQueryParams): Promise<PaginatedLeadsResult> {
  const client = requireSupabase();
  const cols = LEAD_COLUMNS;

  let query = client
    .from('visitor_leads')
    .select(VISITOR_LEADS_SELECT_COLUMNS, { count: 'exact' })
    .order(cols.createdAt, { ascending: false });

  if (params.status !== 'all') {
    query = query.eq(cols.whatsappStatus, params.status);
  }

  if (params.consentFilter === 'consented') {
    query = query.eq(cols.consentGiven, true);
  }

  const cutoff = getDateCutoffIso(params.dateRange);
  if (cutoff) {
    query = query.gte(cols.createdAt, cutoff);
  }

  const term = params.search.trim();
  if (term) {
    const safeTerm = term.replace(/[,()]/g, ' ').trim();
    if (safeTerm) {
      query = query.or(
        `${cols.visitorName}.ilike.%${safeTerm}%,${cols.mobileNumber}.ilike.%${safeTerm}%,${cols.companyName}.ilike.%${safeTerm}%,${cols.visitorDetails}.ilike.%${safeTerm}%`,
      );
    }
  }

  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;
  if (error) {
    throw new Error(error.message || 'Failed to load visitor leads.');
  }

  const rows = Array.isArray(data) ? (data as unknown as Record<string, unknown>[]) : [];
  return {
    leads: rows.map(normalizeLeadRow),
    totalCount: typeof count === 'number' ? count : rows.length,
  };
}

export async function fetchAllLeadsForAnalytics(
  filters?: Pick<LeadQueryParams, 'search' | 'status' | 'consentFilter' | 'dateRange'>,
): Promise<VisitorLead[]> {
  const client = requireSupabase();
  const cols = LEAD_COLUMNS;

  let query = client
    .from('visitor_leads')
    .select(VISITOR_LEADS_SELECT_COLUMNS)
    .order(cols.createdAt, { ascending: false })
    .limit(5000);

  if (filters) {
    if (filters.status !== 'all') {
      query = query.eq(cols.whatsappStatus, filters.status);
    }
    if (filters.consentFilter === 'consented') {
      query = query.eq(cols.consentGiven, true);
    }
    const cutoff = getDateCutoffIso(filters.dateRange);
    if (cutoff) {
      query = query.gte(cols.createdAt, cutoff);
    }
    const term = filters.search.trim();
    if (term) {
      const safeTerm = term.replace(/[,()]/g, ' ').trim();
      if (safeTerm) {
        query = query.or(
          `${cols.visitorName}.ilike.%${safeTerm}%,${cols.mobileNumber}.ilike.%${safeTerm}%,${cols.companyName}.ilike.%${safeTerm}%,${cols.visitorDetails}.ilike.%${safeTerm}%`,
        );
      }
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message || 'Failed to load analytics data.');
  }

  const rows = Array.isArray(data) ? (data as unknown as Record<string, unknown>[]) : [];
  return rows.map(normalizeLeadRow);
}

export function computeLeadStats(leads: VisitorLead[]): LeadStats {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  let pending = 0;
  let sent = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let todayCount = 0;

  for (const lead of leads) {
    switch (lead.whatsappStatus) {
      case 'pending':
        pending += 1;
        break;
      case 'sent':
        sent += 1;
        break;
      case 'delivered':
        delivered += 1;
        break;
      case 'read':
        read += 1;
        break;
      case 'failed':
        failed += 1;
        break;
    }

    const createdMs = new Date(lead.createdAt).getTime();
    if (!Number.isNaN(createdMs) && createdMs >= todayMs) {
      todayCount += 1;
    }
  }

  const attempted = sent + delivered + read + failed;
  const reached = delivered + read;
  const deliveryRate = attempted > 0 ? Math.round(((sent + reached) / attempted) * 100) : 0;
  const readRate = reached > 0 ? Math.round((read / reached) * 100) : 0;

  return {
    total: leads.length,
    pending,
    sent,
    delivered,
    read,
    failed,
    todayCount,
    deliveryRate,
    readRate,
  };
}

export async function createVisitorLead(input: NewVisitorLeadInput): Promise<VisitorLead> {
  const client = requireSupabase();
  const cols = LEAD_COLUMNS;

  if (!input.consentGiven) {
    throw new Error('Visitor WhatsApp consent is mandatory before registration.');
  }

  const trimmedDetails = input.visitorDetails?.trim() || null;

  const payload = {
    [cols.visitorName]: input.visitorName.trim(),
    [cols.visitorDetails]: trimmedDetails,
    [cols.mobileNumber]: input.mobileNumber.trim(),
    [cols.companyName]: input.companyName.trim(),
    [cols.consentGiven]: true,
    [cols.whatsappStatus]: 'pending',
  };

  const { data, error } = await client
    .from('visitor_leads')
    .insert(payload)
    .select(VISITOR_LEADS_SELECT_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to register visitor lead.');
  }

  return normalizeLeadRow(data as unknown as Record<string, unknown>);
}

export async function sendBrochureToLead(
  leadId: string,
  mobileNumber?: string,
): Promise<SendBrochureResponse> {
  if (mobileNumber !== undefined && !isIndianWhatsAppEligible(mobileNumber)) {
    return {
      ok: false,
      leadId,
      code: 'NON_INDIAN_NUMBER',
      error: WHATSAPP_INDIA_ONLY_MESSAGE,
    };
  }

  const client = requireSupabase();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();

  if (sessionError || !sessionData.session?.access_token) {
    return {
      ok: false,
      leadId,
      error: 'Your staff session has expired. Please sign in again.',
    };
  }

  const response = await fetch(WHATSAPP_PROXY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionData.session.access_token}`,
    },
    body: JSON.stringify({ leadId }),
  });

  const rawText = await response.text();
  let parsed: Partial<SendBrochureResponse> = {};
  try {
    parsed = rawText ? (JSON.parse(rawText) as Partial<SendBrochureResponse>) : {};
  } catch {
    parsed = {};
  }

  if (!response.ok || !parsed.ok) {
    return {
      ok: false,
      leadId,
      status: parsed.status,
      code: parsed.code,
      error:
        parsed.error ||
        (response.status === 404
          ? 'WhatsApp backend route (/api/send-brochure) is unreachable in this environment.'
          : `Server returned HTTP ${response.status}.`),
    };
  }

  return {
    ok: true,
    leadId,
    status: parsed.status ?? 'sent',
    messageId: parsed.messageId ?? null,
  };
}

export async function sendBrochureBulk(
  leads: VisitorLead[],
): Promise<{ results: SendBrochureResponse[]; skippedCount: number }> {
  const { eligible, ineligible } = filterWhatsAppEligibleLeads(leads);
  const skippedResults: SendBrochureResponse[] = ineligible.map((lead) => ({
    ok: false,
    leadId: lead.id,
    code: isIndianWhatsAppEligible(lead.mobileNumber) ? 'NO_CONSENT' : 'NON_INDIAN_NUMBER',
    error: isIndianWhatsAppEligible(lead.mobileNumber)
      ? 'WhatsApp consent is required before sending brochure.'
      : WHATSAPP_INDIA_ONLY_MESSAGE,
  }));

  const sentResults: SendBrochureResponse[] = [];
  for (const lead of eligible) {
    sentResults.push(await sendBrochureToLead(lead.id, lead.mobileNumber));
  }

  return {
    results: [...sentResults, ...skippedResults],
    skippedCount: ineligible.length,
  };
}

export function subscribeToVisitorLeads(onChange: () => void): () => void {
  if (!supabase) return () => {};

  const channel = supabase
    .channel('visitor-leads-live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'visitor_leads' },
      () => {
        onChange();
      },
    )
    .subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
