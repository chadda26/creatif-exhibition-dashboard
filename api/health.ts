import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getServerSupabaseConfig } from './_lib/supabaseServer.js';
import {
  DEFAULT_WABOTICK_TEMPLATE_ID,
  isWaBotickConfigured,
} from './_lib/wabotick.js';

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const sb = getServerSupabaseConfig();
  const wb = isWaBotickConfigured();

  return res.status(200).json({
    ok: true,
    supabaseConfigured: Boolean(sb.url && sb.anonKey),
    webhookReady: Boolean(sb.url && sb.serviceRoleKey),
    wabotickConfigured: wb.configured,
    missingWaBotickEnv: wb.missing,
    templateId: process.env.WABOTICK_TEMPLATE_ID?.trim() || DEFAULT_WABOTICK_TEMPLATE_ID,
    templateName: process.env.WABOTICK_TEMPLATE_NAME?.trim() || 'creatif_brochure_delivery',
  });
}
