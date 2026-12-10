import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createServiceRoleSupabase } from './_lib/supabaseServer.js';

const ALLOWED_STATUSES = new Set(['pending', 'sent', 'delivered', 'read', 'failed']);

interface ParsedStatusEvent {
  messageId: string;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  errorMessage?: string;
}

function parseWebhookEvents(body: unknown): ParsedStatusEvent[] {
  if (!body || typeof body !== 'object') return [];
  const obj = body as Record<string, unknown>;
  const events: ParsedStatusEvent[] = [];

  // 1. Standard Meta WhatsApp Cloud API webhook payload
  if (Array.isArray(obj.entry)) {
    for (const entry of obj.entry) {
      const changes = (entry as Record<string, unknown>)?.changes;
      if (!Array.isArray(changes)) continue;
      for (const change of changes) {
        const value = (change as Record<string, unknown>)?.value as Record<string, unknown> | undefined;
        const statuses = value?.statuses;
        if (!Array.isArray(statuses)) continue;
        for (const st of statuses) {
          const item = st as Record<string, unknown>;
          const id = typeof item.id === 'string' ? item.id : '';
          const status = typeof item.status === 'string' ? item.status.toLowerCase() : '';
          if (id && ALLOWED_STATUSES.has(status)) {
            const errors = Array.isArray(item.errors) ? (item.errors as Record<string, unknown>[]) : [];
            const errMsg = errors[0]?.title || errors[0]?.message;
            events.push({
              messageId: id,
              status: status as ParsedStatusEvent['status'],
              errorMessage: typeof errMsg === 'string' ? errMsg : undefined,
            });
          }
        }
      }
    }
  }

  // 2. Flat JSON callback format or nested data wrapper (message_id / wamid + status)
  const dataObj =
    obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : null;
  const flatId =
    (typeof obj.message_id === 'string' && obj.message_id) ||
    (typeof obj.messageId === 'string' && obj.messageId) ||
    (typeof obj.wamid === 'string' && obj.wamid) ||
    (dataObj && typeof dataObj.message_id === 'string' && dataObj.message_id) ||
    (dataObj && typeof dataObj.messageId === 'string' && dataObj.messageId) ||
    '';
  const rawFlatStatus =
    (typeof obj.status === 'string' && obj.status) ||
    (dataObj && typeof dataObj.status === 'string' && dataObj.status) ||
    '';
  const flatStatus = rawFlatStatus.toLowerCase();
  if (flatId && ALLOWED_STATUSES.has(flatStatus)) {
    events.push({
      messageId: flatId,
      status: flatStatus as ParsedStatusEvent['status'],
      errorMessage:
        (typeof obj.error === 'string' && obj.error) ||
        (dataObj && typeof dataObj.error === 'string' && dataObj.error) ||
        undefined,
    });
  }

  return events;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    const verifyToken = process.env.WABOTICK_WEBHOOK_VERIFY_TOKEN?.trim();
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && verifyToken && token === verifyToken && typeof challenge === 'string') {
      return res.status(200).send(challenge);
    }
    return res.status(403).json({ ok: false, error: 'Webhook verification failed.' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  }

  const expectedSecret = process.env.WABOTICK_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const provided =
      (typeof req.headers['x-webhook-secret'] === 'string' && req.headers['x-webhook-secret']) ||
      (typeof req.query.secret === 'string' && req.query.secret) ||
      '';
    if (provided !== expectedSecret) {
      return res.status(401).json({ ok: false, error: 'Unauthorized webhook request.' });
    }
  }

  const supabase = createServiceRoleSupabase();
  if (!supabase) {
    return res.status(503).json({
      ok: false,
      error: 'SUPABASE_SERVICE_ROLE_KEY is required on the server to process async webhook updates.',
    });
  }

  const events = parseWebhookEvents(req.body);
  if (events.length === 0) {
    return res.status(200).json({ ok: true, processed: 0 });
  }

  let updated = 0;
  for (const evt of events) {
    const nowIso = new Date().toISOString();
    const patch: Record<string, unknown> = {
      whatsapp_status: evt.status,
    };

    if (evt.status === 'sent') {
      patch.whatsapp_sent_at = nowIso;
    } else if (evt.status === 'delivered') {
      patch.whatsapp_delivered_at = nowIso;
    } else if (evt.status === 'failed' && evt.errorMessage) {
      patch.whatsapp_error = evt.errorMessage;
    }

    const { error } = await supabase
      .from('visitor_leads')
      .update(patch)
      .eq('whatsapp_message_id', evt.messageId);
    if (!error) updated += 1;
  }

  return res.status(200).json({ ok: true, processed: events.length, updated });
}
