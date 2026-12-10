import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyAuthorizedStaff } from './_lib/supabaseServer.js';
import { sendBrochureViaWaBotick, WaBotickConfigError } from './_lib/wabotick.js';

const VISITOR_LEADS_SELECT_COLUMNS = [
  'id',
  'visitor_name',
  'mobile_number',
  'company_name',
  'consent_given',
  'whatsapp_status',
  'whatsapp_message_id',
  'whatsapp_error',
  'created_at',
  'whatsapp_sent_at',
  'whatsapp_delivered_at',
].join(', ');

interface VisitorLeadRow {
  id: string;
  visitor_name: string | null;
  mobile_number: string | null;
  company_name: string | null;
  consent_given: boolean | null;
  whatsapp_status: string | null;
  whatsapp_message_id: string | null;
  whatsapp_error: string | null;
  created_at: string | null;
  whatsapp_sent_at: string | null;
  whatsapp_delivered_at: string | null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  try {
    const { supabase } = await verifyAuthorizedStaff(req.headers.authorization);

    const leadId = typeof req.body?.leadId === 'string' ? req.body.leadId.trim() : '';
    if (!leadId) {
      return res.status(400).json({ ok: false, error: 'Missing required field: leadId.' });
    }

    const { data, error: fetchError } = await supabase
      .from('visitor_leads')
      .select(VISITOR_LEADS_SELECT_COLUMNS)
      .eq('id', leadId)
      .single();

    if (fetchError || !data) {
      return res.status(404).json({
        ok: false,
        leadId,
        error: fetchError?.message || 'Visitor lead not found or access denied by RLS.',
      });
    }

    const lead = data as unknown as VisitorLeadRow;
    if (lead.consent_given !== true) {
      return res.status(400).json({
        ok: false,
        leadId,
        error: 'Cannot send WhatsApp brochure without visitor consent (consent_given = true).',
      });
    }

    const phone = (lead.mobile_number || '').replace(/\s+/g, '');

    if (!/^\+91[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        ok: false,
        leadId,
        error: `Invalid Indian mobile number format (${lead.mobile_number ?? ''}). Expected +91XXXXXXXXXX.`,
      });
    }

    const result = await sendBrochureViaWaBotick({ phone });

    if (!result.ok || !result.messageId) {
      const errorText = result.error || 'WaBotick delivery request failed.';
      const { error: updateError } = await supabase
        .from('visitor_leads')
        .update({
          whatsapp_status: 'failed',
          whatsapp_error: errorText,
        })
        .eq('id', leadId);

      if (updateError) {
        return res.status(502).json({
          ok: false,
          leadId,
          status: 'failed',
          error: `${errorText} (Note: failed to persist error status: ${updateError.message})`,
        });
      }

      return res.status(502).json({
        ok: false,
        leadId,
        status: 'failed',
        error: errorText,
      });
    }

    const { error: successUpdateError } = await supabase
      .from('visitor_leads')
      .update({
        whatsapp_status: 'sent',
        whatsapp_message_id: result.messageId,
        whatsapp_error: null,
        whatsapp_sent_at: new Date().toISOString(),
      })
      .eq('id', leadId);

    if (successUpdateError) {
      return res.status(500).json({
        ok: false,
        leadId,
        error: `Brochure was dispatched via WaBotick, but updating visitor_leads failed: ${successUpdateError.message}`,
      });
    }

    return res.status(200).json({
      ok: true,
      leadId,
      status: 'sent',
      messageId: result.messageId,
    });
  } catch (err) {
    if (err instanceof WaBotickConfigError) {
      return res.status(503).json({
        ok: false,
        code: 'WABOTICK_NOT_CONFIGURED',
        error: err.message,
      });
    }

    const statusCode =
      typeof (err as { statusCode?: number }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;

    return res.status(statusCode).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Unexpected server error.',
    });
  }
}
