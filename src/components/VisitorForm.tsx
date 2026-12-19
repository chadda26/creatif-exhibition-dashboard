import React, { useState } from 'react';
import { Building2, CheckCircle2, FileText, Loader2, Phone, Send, User, UserPlus } from 'lucide-react';
import type { CountryCode } from 'libphonenumber-js';
import { WHATSAPP_TEMPLATE_NAME } from '../lib/supabase';
import { createVisitorLead, sendBrochureToLead } from '../services/leadsService';
import type { VisitorLead } from '../types/lead';
import {
  detectCountryFromInput,
  validatePhoneNumber,
  WHATSAPP_INDIA_ONLY_MESSAGE,
} from '../utils/phone';
import { CountryCodeSelect } from './CountryCodeSelect';

interface VisitorFormProps {
  onLeadCreated: (lead: VisitorLead, feedback?: { type: 'success' | 'warning' | 'error'; text: string }) => void;
}

export const VisitorForm: React.FC<VisitorFormProps> = ({ onLeadCreated }) => {
  const [name, setName] = useState('');
  const [visitorDetails, setVisitorDetails] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>('IN');
  const [phoneInput, setPhoneInput] = useState('');
  const [company, setCompany] = useState('');
  const [consent, setConsent] = useState(false);
  const [submittingMode, setSubmittingMode] = useState<'save' | 'save_and_send' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const phoneCheck = phoneInput.trim() ? validatePhoneNumber(phoneInput, selectedCountry) : null;
  const isNonIndianWhatsAppRestricted =
    selectedCountry !== 'IN' || Boolean(phoneCheck?.valid && !phoneCheck.isIndianWhatsAppEligible);

  const handlePhoneInputChange = (value: string) => {
    setPhoneInput(value);
    const detected = detectCountryFromInput(value);
    if (detected) {
      setSelectedCountry(detected);
    }
  };

  const handleRegister = async (sendImmediately: boolean) => {
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedCompany = company.trim();
    if (trimmedName.length < 2) {
      setFormError('Please enter the visitor’s full name (at least 2 characters).');
      return;
    }

    const validatedPhone = validatePhoneNumber(phoneInput, selectedCountry);
    if (!validatedPhone.valid) {
      setFormError(validatedPhone.error || 'Enter a valid mobile number.');
      return;
    }

    if (sendImmediately && !validatedPhone.isIndianWhatsAppEligible) {
      setFormError(WHATSAPP_INDIA_ONLY_MESSAGE);
      return;
    }

    if (trimmedCompany.length < 2) {
      setFormError('Please enter the visitor’s company or organization name.');
      return;
    }

    if (!consent) {
      setFormError('Mandatory WhatsApp consent must be confirmed before registering a visitor.');
      return;
    }

    setSubmittingMode(sendImmediately ? 'save_and_send' : 'save');
    try {
      const created = await createVisitorLead({
        visitorName: trimmedName,
        visitorDetails: visitorDetails.trim() || null,
        mobileNumber: validatedPhone.e164,
        companyName: trimmedCompany,
        consentGiven: true,
      });

      setName('');
      setVisitorDetails('');
      setSelectedCountry('IN');
      setPhoneInput('');
      setCompany('');
      setConsent(false);

      if (!sendImmediately) {
        onLeadCreated(created, {
          type: 'success',
          text: `${created.visitorName} registered with status Pending.`,
        });
        return;
      }

      const sendResult = await sendBrochureToLead(created.id, created.mobileNumber);
      if (sendResult.ok) {
        onLeadCreated(
          {
            ...created,
            whatsappStatus: sendResult.status ?? 'sent',
            whatsappMessageId: sendResult.messageId ?? null,
          },
          {
            type: 'success',
            text: `Registered ${created.visitorName} and dispatched brochure (${WHATSAPP_TEMPLATE_NAME}).`,
          },
        );
      } else {
        onLeadCreated(created, {
          type: 'warning',
          text: `${created.visitorName} was saved, but brochure send failed: ${sendResult.error ?? 'Unknown error'}`,
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to register visitor.');
    } finally {
      setSubmittingMode(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Register Visitor</h2>
          <p className="text-xs text-slate-500">Capture booth inquiries and verified WhatsApp consent</p>
        </div>
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <UserPlus className="h-4 w-4" />
        </span>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {formError}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleRegister(false);
        }}
        className="space-y-3.5"
      >
        <div>
          <label htmlFor="visitor-name" className="mb-1 block text-xs font-semibold text-slate-700">
            Visitor Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="visitor-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="visitor-details" className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Visitor Details / Requirements</span>
            <span className="font-normal text-slate-400">Optional</span>
          </label>
          <div className="relative">
            <FileText className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <textarea
              id="visitor-details"
              rows={3}
              value={visitorDetails}
              onChange={(e) => setVisitorDetails(e.target.value)}
              placeholder="Write visitor interests, products discussed, questions, pricing requests, demo requirements, or follow-up notes..."
              className="w-full resize-y rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="visitor-phone" className="mb-1 block text-xs font-semibold text-slate-700">
            Mobile Number <span className="text-rose-500">*</span>
          </label>
          <div className="flex items-center gap-2">
            <CountryCodeSelect
              value={selectedCountry}
              onChange={setSelectedCountry}
              disabled={submittingMode !== null}
            />
            <div className="relative flex-1">
              <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="visitor-phone"
                type="tel"
                inputMode="tel"
                required
                value={phoneInput}
                onChange={(e) => handlePhoneInputChange(e.target.value)}
                placeholder={selectedCountry === 'IN' ? '98765 43210' : 'Enter mobile number'}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 tabular-nums outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
          {phoneCheck && (
            <p className={`mt-1 text-[11px] ${phoneCheck.valid ? 'text-emerald-600' : 'text-amber-600'}`}>
              {phoneCheck.valid ? `E.164: ${phoneCheck.e164} (${phoneCheck.formatted})` : phoneCheck.error}
            </p>
          )}
          {isNonIndianWhatsAppRestricted && (
            <p className="mt-1 text-[11px] font-medium text-amber-700">
              {WHATSAPP_INDIA_ONLY_MESSAGE}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="visitor-company" className="mb-1 block text-xs font-semibold text-slate-700">
            Company Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="visitor-company"
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Bharat Precision Works"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700 transition hover:border-indigo-300">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            <span className="font-semibold text-slate-900">WhatsApp Opt-In Consent (Required):</span> Visitor
            explicitly consents to receive the Creatif Technologies brochure via WhatsApp template{' '}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px]">{WHATSAPP_TEMPLATE_NAME}</code>.
          </span>
        </label>

        <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
          <button
            type="submit"
            disabled={submittingMode !== null}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submittingMode === 'save' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-indigo-600" />
            )}
            <span>Save Lead</span>
          </button>

          <button
            type="button"
            onClick={() => void handleRegister(true)}
            disabled={submittingMode !== null || isNonIndianWhatsAppRestricted}
            title={isNonIndianWhatsAppRestricted ? WHATSAPP_INDIA_ONLY_MESSAGE : undefined}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submittingMode === 'save_and_send' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Save &amp; Send Brochure</span>
          </button>
        </div>
      </form>
    </section>
  );
};
