export const DEFAULT_WABOTICK_API_URL =
  'https://app.wabotick.com/api/v1/whatsapp/send/template';
export const DEFAULT_WABOTICK_PHONE_NUMBER_ID = '1185738051300105';
export const DEFAULT_WABOTICK_TEMPLATE_ID = '482353';

export class WaBotickConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WaBotickConfigError';
  }
}

export interface WaBotickSendInput {
  phone: string;
}

export interface WaBotickSendResult {
  ok: boolean;
  messageId: string | null;
  error?: string;
  rawStatus?: number;
}

function getWaBotickConfig() {
  const apiUrl = process.env.WABOTICK_API_URL?.trim() || DEFAULT_WABOTICK_API_URL;
  const apiToken = process.env.WABOTICK_API_TOKEN?.trim() || '';
  const phoneNumberId =
    process.env.WABOTICK_PHONE_NUMBER_ID?.trim() || DEFAULT_WABOTICK_PHONE_NUMBER_ID;
  const templateId = process.env.WABOTICK_TEMPLATE_ID?.trim() || DEFAULT_WABOTICK_TEMPLATE_ID;

  return { apiUrl, apiToken, phoneNumberId, templateId };
}

function extractMessageId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  const directKeys = ['message_id', 'messageId', 'wa_message_id', 'wamid', 'id'];
  for (const key of directKeys) {
    if (typeof obj[key] === 'string' && obj[key].trim()) {
      return obj[key].trim();
    }
  }

  if (Array.isArray(obj.messages) && obj.messages.length > 0) {
    const first = obj.messages[0] as Record<string, unknown> | undefined;
    if (first && typeof first.id === 'string' && first.id.trim()) {
      return first.id.trim();
    }
  }

  if (obj.data && typeof obj.data === 'object') {
    return extractMessageId(obj.data);
  }

  return null;
}

function detectPayloadError(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  const normalizedStatus =
    typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : obj.status;

  if (
    normalizedStatus === '0' ||
    normalizedStatus === 0 ||
    normalizedStatus === false ||
    normalizedStatus === 'error' ||
    normalizedStatus === 'failed' ||
    normalizedStatus === 'fail' ||
    obj.success === false
  ) {
    return (
      (typeof obj.message === 'string' && obj.message.trim()) ||
      (typeof obj.error === 'string' && obj.error.trim()) ||
      'WaBotick API reported failure status.'
    );
  }

  if (obj.error) {
    if (typeof obj.error === 'string' && obj.error.trim()) return obj.error.trim();
    if (typeof obj.error === 'object') {
      const errObj = obj.error as Record<string, unknown>;
      if (typeof errObj.message === 'string' && errObj.message.trim()) {
        return errObj.message.trim();
      }
      return JSON.stringify(obj.error);
    }
  }

  return null;
}

export function isWaBotickConfigured(): { configured: boolean; missing: string[] } {
  const { apiUrl, apiToken, phoneNumberId, templateId } = getWaBotickConfig();
  const missing: string[] = [];
  if (!apiUrl) missing.push('WABOTICK_API_URL');
  if (!apiToken) missing.push('WABOTICK_API_TOKEN');
  if (!phoneNumberId) missing.push('WABOTICK_PHONE_NUMBER_ID');
  if (!templateId) missing.push('WABOTICK_TEMPLATE_ID');
  return { configured: missing.length === 0, missing };
}

export async function sendBrochureViaWaBotick(
  input: WaBotickSendInput,
): Promise<WaBotickSendResult> {
  const { apiUrl, apiToken, phoneNumberId, templateId } = getWaBotickConfig();

  const missing: string[] = [];
  if (!apiUrl) missing.push('WABOTICK_API_URL');
  if (!apiToken) missing.push('WABOTICK_API_TOKEN');
  if (!phoneNumberId) missing.push('WABOTICK_PHONE_NUMBER_ID');
  if (!templateId) missing.push('WABOTICK_TEMPLATE_ID');

  if (missing.length > 0) {
    throw new WaBotickConfigError(
      `WaBotick server integration is incomplete. Missing environment variable(s): ${missing.join(', ')}.`,
    );
  }

  // Strip leading '+' and formatting characters for WaBotick phone_number (e.g. 919876543210)
  // while preserving +91XXXXXXXXXX in public.visitor_leads.
  const phoneNumber = input.phone.replace(/\D/g, '');
  if (!/^91[6-9]\d{9}$/.test(phoneNumber)) {
    return {
      ok: false,
      messageId: null,
      error: `Invalid recipient mobile number for WaBotick (${input.phone}). Expected 91XXXXXXXXXX.`,
    };
  }

  const formBody = new URLSearchParams({
    apiToken,
    phone_number_id: phoneNumberId,
    template_id: templateId,
    phone_number: phoneNumber,
  });

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  });

  const rawText = await response.text();
  let responseJson: unknown = null;
  try {
    responseJson = rawText ? JSON.parse(rawText) : null;
  } catch {
    responseJson = null;
  }

  if (!response.ok) {
    const errMsg =
      detectPayloadError(responseJson) ||
      `WaBotick API returned HTTP ${response.status}${rawText ? `: ${rawText.slice(0, 200)}` : ''}`;
    return {
      ok: false,
      messageId: null,
      error: errMsg,
      rawStatus: response.status,
    };
  }

  const payloadError = detectPayloadError(responseJson);
  if (payloadError) {
    return {
      ok: false,
      messageId: null,
      error: payloadError,
      rawStatus: response.status,
    };
  }

  const messageId = extractMessageId(responseJson);
  if (!messageId) {
    return {
      ok: false,
      messageId: null,
      error: 'WaBotick API response did not include a valid message_id.',
      rawStatus: response.status,
    };
  }

  return {
    ok: true,
    messageId,
    rawStatus: response.status,
  };
}
