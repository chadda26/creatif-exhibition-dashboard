import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COUNTRY_OPTIONS,
  detectCountryFromInput,
  filterWhatsAppEligibleLeads,
  formatPhoneDisplay,
  getPhoneCountryFlag,
  isIndianWhatsAppEligible,
  validatePhoneNumber,
  WHATSAPP_INDIA_ONLY_MESSAGE,
} from '../src/utils/phone.ts';
import { generateLeadsCsv } from '../src/utils/csvExport.ts';
import type { VisitorLead } from '../src/types/lead.ts';

test('COUNTRY_OPTIONS defaults to India (+91) first and includes international countries', () => {
  assert.ok(COUNTRY_OPTIONS.length > 200);
  assert.equal(COUNTRY_OPTIONS[0].iso, 'IN');
  assert.equal(COUNTRY_OPTIONS[0].dialCode, '+91');
  const us = COUNTRY_OPTIONS.find((c) => c.iso === 'US');
  const ae = COUNTRY_OPTIONS.find((c) => c.iso === 'AE');
  assert.equal(us?.dialCode, '+1');
  assert.equal(ae?.dialCode, '+971');
});

test('Indian mobile numbers validate to E.164 and are WhatsApp eligible', () => {
  for (const input of ['9876543210', '09876543210', '919876543210', '+91 98765 43210', '+919876543210']) {
    const res = validatePhoneNumber(input, 'IN');
    assert.equal(res.valid, true, `Expected valid for ${input}`);
    assert.equal(res.e164, '+919876543210');
    assert.equal(res.country, 'IN');
    assert.equal(res.isIndianWhatsAppEligible, true);
    assert.equal(isIndianWhatsAppEligible(input), true);
  }
});

test('International numbers validate to E.164 but are restricted from WhatsApp sending', () => {
  const cases: Array<{ input: string; country: 'US' | 'GB' | 'AE' | 'SG' | 'DE'; expectedE164: string }> = [
    { input: '4155552671', country: 'US', expectedE164: '+14155552671' },
    { input: '7400123456', country: 'GB', expectedE164: '+447400123456' },
    { input: '501234567', country: 'AE', expectedE164: '+971501234567' },
    { input: '81234567', country: 'SG', expectedE164: '+6581234567' },
    { input: '15123456789', country: 'DE', expectedE164: '+4915123456789' },
  ];

  for (const tc of cases) {
    const res = validatePhoneNumber(tc.input, tc.country);
    assert.equal(res.valid, true, `Expected valid for ${tc.country}:${tc.input}`);
    assert.equal(res.e164, tc.expectedE164);
    assert.equal(res.country, tc.country);
    assert.equal(res.isIndianWhatsAppEligible, false);
    assert.equal(isIndianWhatsAppEligible(res.e164), false);
    assert.equal(getPhoneCountryFlag(res.e164) !== null, true);
  }

  assert.equal(detectCountryFromInput('+44 7400 123456'), 'GB');
  assert.equal(detectCountryFromInput('+1 415 555 2671'), 'US');
});

test('Invalid numbers fail validation and are never WhatsApp eligible', () => {
  for (const [input, country] of [
    ['', 'IN'],
    ['12345', 'IN'],
    ['1234567890', 'IN'],
    ['0000000000', 'IN'],
    ['abc-def', 'US'],
    ['+1 123', 'US'],
  ] as const) {
    const res = validatePhoneNumber(input, country);
    assert.equal(res.valid, false, `Expected invalid for ${country}:${input}`);
    assert.equal(res.isIndianWhatsAppEligible, false);
  }
});

test('Existing Indian records and bulk filtering enforce +91 WhatsApp eligibility', () => {
  const leads: VisitorLead[] = [
    {
      id: 'lead-in',
      visitorName: 'Aarav Sharma',
      visitorDetails: 'Interested in CNC system',
      mobileNumber: '+919876543210',
      companyName: 'Bharat Works',
      consentGiven: true,
      whatsappStatus: 'pending',
      whatsappMessageId: null,
      whatsappError: null,
      createdAt: '2026-12-19T06:00:00.000Z',
      whatsappSentAt: null,
      whatsappDeliveredAt: null,
    },
    {
      id: 'lead-legacy-in',
      visitorName: 'Priya Nair',
      visitorDetails: null,
      mobileNumber: '+91 98201 12345',
      companyName: 'Nair Precision',
      consentGiven: true,
      whatsappStatus: 'sent',
      whatsappMessageId: 'wamid.123',
      whatsappError: null,
      createdAt: '2026-12-19T05:00:00.000Z',
      whatsappSentAt: '2026-12-19T05:01:00.000Z',
      whatsappDeliveredAt: null,
    },
    {
      id: 'lead-us',
      visitorName: 'John Miller',
      visitorDetails: 'Export inquiry',
      mobileNumber: '+14155552671',
      companyName: 'Pacific Robotics',
      consentGiven: true,
      whatsappStatus: 'pending',
      whatsappMessageId: null,
      whatsappError: null,
      createdAt: '2026-12-19T06:10:00.000Z',
      whatsappSentAt: null,
      whatsappDeliveredAt: null,
    },
  ];

  assert.equal(formatPhoneDisplay(leads[0].mobileNumber), '+91 98765 43210');
  assert.equal(formatPhoneDisplay(leads[2].mobileNumber), '+1 415 555 2671');

  const { eligible, ineligible } = filterWhatsAppEligibleLeads(leads);
  assert.deepEqual(
    eligible.map((l) => l.id),
    ['lead-in', 'lead-legacy-in'],
  );
  assert.deepEqual(
    ineligible.map((l) => l.id),
    ['lead-us'],
  );

  assert.equal(
    WHATSAPP_INDIA_ONLY_MESSAGE,
    'WhatsApp messaging is currently available only for Indian numbers.',
  );

  const csv = generateLeadsCsv(leads);
  assert.ok(csv.includes('Mobile Number'));
  assert.ok(csv.includes('+91 98765 43210'));
  assert.ok(csv.includes('+1 415 555 2671'));
});
