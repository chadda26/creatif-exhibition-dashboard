import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';

export const WHATSAPP_INDIA_ONLY_MESSAGE =
  'WhatsApp messaging is currently available only for Indian numbers.';

export interface CountryOption {
  iso: CountryCode;
  name: string;
  callingCode: string;
  dialCode: string;
  flag: string;
}

export interface PhoneValidationResult {
  valid: boolean;
  e164: string;
  normalized: string; // Alias of e164 for backward compatibility
  formatted: string;
  country?: CountryCode;
  callingCode?: string;
  isIndianWhatsAppEligible: boolean;
  error?: string;
}

export function countryCodeToFlag(iso: string): string {
  const upper = iso.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
  return upper.replace(/./g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
}

const regionNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

function buildCountryOptions(): CountryOption[] {
  const options: CountryOption[] = getCountries().map((iso) => {
    const callingCode = getCountryCallingCode(iso);
    const name = regionNames?.of(iso) || iso;
    return {
      iso,
      name,
      callingCode,
      dialCode: `+${callingCode}`,
      flag: countryCodeToFlag(iso),
    };
  });

  options.sort((a, b) => {
    if (a.iso === 'IN') return -1;
    if (b.iso === 'IN') return 1;
    return a.name.localeCompare(b.name);
  });

  return options;
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = buildCountryOptions();

const COUNTRY_BY_ISO = new Map<CountryCode, CountryOption>(
  COUNTRY_OPTIONS.map((opt) => [opt.iso, opt]),
);

export function getCountryOption(iso: CountryCode): CountryOption | undefined {
  return COUNTRY_BY_ISO.get(iso);
}

function prepareRawInput(input: string, defaultCountry: CountryCode): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Preserve compatibility with 12-digit 91XXXXXXXXXX inputs when India is selected
  const compact = trimmed.replace(/[\s\-().]/g, '');
  if (defaultCountry === 'IN' && /^91[6-9]\d{9}$/.test(compact)) {
    return `+${compact}`;
  }

  return trimmed;
}

export function validatePhoneNumber(
  input: string,
  defaultCountry: CountryCode = 'IN',
): PhoneValidationResult {
  const prepared = prepareRawInput(input, defaultCountry);
  if (!prepared) {
    return {
      valid: false,
      e164: '',
      normalized: '',
      formatted: '',
      isIndianWhatsAppEligible: false,
      error: 'Enter a valid mobile number.',
    };
  }

  const parsed = parsePhoneNumberFromString(prepared, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    const countryName = getCountryOption(defaultCountry)?.name || defaultCountry;
    return {
      valid: false,
      e164: input.trim(),
      normalized: input.trim(),
      formatted: input.trim(),
      isIndianWhatsAppEligible: false,
      error: `Enter a valid ${countryName} or international phone number.`,
    };
  }

  const e164 = parsed.number;
  if (e164.startsWith('+91') && !/^\+91[6-9]\d{9}$/.test(e164)) {
    return {
      valid: false,
      e164,
      normalized: e164,
      formatted: parsed.formatInternational(),
      country: parsed.country,
      callingCode: parsed.countryCallingCode,
      isIndianWhatsAppEligible: false,
      error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }

  const isIndianWhatsApp = e164.startsWith('+91') && /^\+91[6-9]\d{9}$/.test(e164);

  return {
    valid: true,
    e164,
    normalized: e164,
    formatted: parsed.formatInternational(),
    country: parsed.country,
    callingCode: parsed.countryCallingCode,
    isIndianWhatsAppEligible: isIndianWhatsApp,
  };
}

export function detectCountryFromInput(input: string): CountryCode | undefined {
  const trimmed = input.trim();
  if (!trimmed.startsWith('+')) return undefined;
  const parsed = parsePhoneNumberFromString(trimmed);
  return parsed?.country;
}

/**
 * Checks if a stored or entered phone number is eligible for WaBotick WhatsApp messaging (+91 Indian mobile).
 */
export function isIndianWhatsAppEligible(phone: string): boolean {
  const result = validatePhoneNumber(phone, 'IN');
  return result.valid && result.isIndianWhatsAppEligible;
}

export function formatPhoneDisplay(phone: string): string {
  const trimmed = phone.trim();
  if (!trimmed) return '';
  const parsed = parsePhoneNumberFromString(prepareRawInput(trimmed, 'IN'), 'IN');
  if (parsed && parsed.isValid()) {
    return parsed.formatInternational();
  }
  return trimmed;
}

export function getPhoneCountryFlag(phone: string): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return null;
  const parsed = parsePhoneNumberFromString(prepareRawInput(trimmed, 'IN'), 'IN');
  if (parsed?.country) {
    return countryCodeToFlag(parsed.country);
  }
  if (trimmed.startsWith('+91')) {
    return countryCodeToFlag('IN');
  }
  return null;
}

export function filterWhatsAppEligibleLeads<
  T extends { mobileNumber: string; consentGiven: boolean },
>(leads: T[]): { eligible: T[]; ineligible: T[] } {
  const eligible: T[] = [];
  const ineligible: T[] = [];
  for (const lead of leads) {
    if (lead.consentGiven && isIndianWhatsAppEligible(lead.mobileNumber)) {
      eligible.push(lead);
    } else {
      ineligible.push(lead);
    }
  }
  return { eligible, ineligible };
}

/**
 * Backward-compatible helper retained for Indian mobile validation callers.
 */
export function validateIndianMobile(input: string): PhoneValidationResult {
  const result = validatePhoneNumber(input, 'IN');
  if (!result.valid || !result.isIndianWhatsAppEligible) {
    return {
      ...result,
      valid: false,
      error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.',
    };
  }
  return result;
}

export function formatIndianMobileDisplay(phone: string): string {
  return formatPhoneDisplay(phone);
}
