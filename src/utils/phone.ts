/**
 * Normalizes and validates Indian mobile numbers (+91 followed by 10 digits starting with 6-9).
 */
export interface PhoneValidationResult {
  valid: boolean;
  normalized: string; // E.164 format: +91XXXXXXXXXX
  digits10: string;   // 10-digit subscriber number
  formatted: string;  // Display format: +91 XXXXX XXXXX
  error?: string;
}

export function validateIndianMobile(input: string): PhoneValidationResult {
  const cleaned = input.replace(/[\s\-().]/g, '');
  let digits10 = '';

  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    digits10 = cleaned.slice(3);
  } else if (/^91[6-9]\d{9}$/.test(cleaned)) {
    digits10 = cleaned.slice(2);
  } else if (/^0[6-9]\d{9}$/.test(cleaned)) {
    digits10 = cleaned.slice(1);
  } else if (/^[6-9]\d{9}$/.test(cleaned)) {
    digits10 = cleaned;
  } else {
    return {
      valid: false,
      normalized: input.trim(),
      digits10: '',
      formatted: input.trim(),
      error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }

  return {
    valid: true,
    normalized: `+91${digits10}`,
    digits10,
    formatted: `+91 ${digits10.slice(0, 5)} ${digits10.slice(5)}`,
  };
}

export function formatIndianMobileDisplay(phone: string): string {
  const parsed = validateIndianMobile(phone);
  return parsed.valid ? parsed.formatted : phone;
}
