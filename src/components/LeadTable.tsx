import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import type { LeadQueryParams, VisitorLead, WhatsAppStatus } from '../types/lead';
import { WHATSAPP_STATUSES } from '../types/lead';
import {
  formatPhoneDisplay,
  getPhoneCountryFlag,
  isIndianWhatsAppEligible,
  WHATSAPP_INDIA_ONLY_MESSAGE,
} from '../utils/phone';
import { StatusBadge } from './StatusBadge';

interface LeadTableProps {
  leads: VisitorLead[];
  totalCount: number;
  loading: boolean;
  sendingLeadId: string | null;
  query: LeadQueryParams;
  exporting: boolean;
  onQueryChange: (patch: Partial<LeadQueryParams>) => void;
  onSendBrochure: (lead: VisitorLead) => void;
  onExportCsv: () => void;
  onRefresh: () => void;
}

function formatDateTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: '' };
  return {
    date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };
}

export const LeadTable: React.FC<LeadTableProps> = ({
  leads,
  totalCount,
  loading,
  sendingLeadId,
  query,
  exporting,
  onQueryChange,
  onSendBrochure,
  onExportCsv,
  onRefresh,
}) => {
  const [expandedLeadIds, setExpandedLeadIds] = useState<Set<string>>(() => new Set());

  const toggleExpanded = (leadId: string) => {
    setExpandedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) {
        next.delete(leadId);
      } else {
        next.add(leadId);
      }
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / query.pageSize));
  const startItem = totalCount === 0 ? 0 : (query.page - 1) * query.pageSize + 1;
  const endItem = Math.min(totalCount, query.page * query.pageSize);

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Visitor Lead History</h2>
            <p className="text-xs text-slate-500">
              Showing <span className="font-semibold text-slate-700">{startItem}</span>–
              <span className="font-semibold text-slate-700">{endItem}</span> of{' '}
              <span className="font-semibold text-slate-700">{totalCount}</span> leads
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              disabled={exporting || totalCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>Export Excel CSV</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query.search}
              onChange={(e) => onQueryChange({ search: e.target.value, page: 1 })}
              placeholder="Search name, mobile, company, or details..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-xs text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="relative md:col-span-3">
            <Filter className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              aria-label="Filter by WhatsApp status"
              value={query.status}
              onChange={(e) =>
                onQueryChange({ status: e.target.value as WhatsAppStatus | 'all', page: 1 })
              }
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-8 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All Statuses</option>
              {WHATSAPP_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by date range"
              value={query.dateRange}
              onChange={(e) =>
                onQueryChange({
                  dateRange: e.target.value as LeadQueryParams['dateRange'],
                  page: 1,
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Rows per page"
              value={query.pageSize}
              onChange={(e) => onQueryChange({ pageSize: Number(e.target.value), page: 1 })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th className="px-4 py-3">Visitor</th>
              <th className="px-4 py-3">Mobile Number</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">WhatsApp</th>
              <th className="px-4 py-3">Registered</th>
              <th className="px-4 py-3 text-right">Brochure Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && leads.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-indigo-600" />
                  Loading visitor leads...
                </td>
              </tr>
            ) : leads.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  No visitor leads match the current search or filters.
                </td>
              </tr>
            ) : (
              leads.map((lead) => {
                const ts = formatDateTime(lead.createdAt);
                const sentTs = lead.whatsappSentAt ? formatDateTime(lead.whatsappSentAt) : null;
                const deliveredTs = lead.whatsappDeliveredAt
                  ? formatDateTime(lead.whatsappDeliveredAt)
                  : null;
                const isSending = sendingLeadId === lead.id;
                const isWhatsAppEligible = isIndianWhatsAppEligible(lead.mobileNumber);
                const canSend = lead.consentGiven && isWhatsAppEligible;
                const phoneFlag = getPhoneCountryFlag(lead.mobileNumber);
                const alreadySent =
                  lead.whatsappStatus === 'sent' ||
                  lead.whatsappStatus === 'delivered' ||
                  lead.whatsappStatus === 'read';
                const isExpanded = expandedLeadIds.has(lead.id);
                const hasDetails = Boolean(lead.visitorDetails);

                return (
                  <React.Fragment key={lead.id}>
                    <tr className="transition hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{lead.visitorName}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck
                              className={`h-3 w-3 ${lead.consentGiven ? 'text-emerald-600' : 'text-slate-300'}`}
                            />
                            <span>{lead.consentGiven ? 'Consent verified' : 'No consent'}</span>
                          </span>
                          {hasDetails && (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(lead.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700 transition hover:bg-indigo-100"
                            >
                              <FileText className="h-3 w-3" />
                              <span>{isExpanded ? 'Hide details' : 'View details'}</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                    <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        {phoneFlag && (
                          <span className="text-sm leading-none" aria-hidden="true">
                            {phoneFlag}
                          </span>
                        )}
                        <span>{formatPhoneDisplay(lead.mobileNumber)}</span>
                      </span>
                    </td>

                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{lead.companyName}</td>

                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={lead.whatsappStatus} errorTitle={lead.whatsappError} />
                        {lead.whatsappStatus === 'failed' && lead.whatsappError && (
                          <span className="max-w-[200px] truncate text-[11px] text-rose-600" title={lead.whatsappError}>
                            {lead.whatsappError}
                          </span>
                        )}
                        {deliveredTs ? (
                          <span className="text-[10px] text-slate-500">
                            Delivered: {deliveredTs.date}, {deliveredTs.time}
                          </span>
                        ) : (
                          sentTs && (
                            <span className="text-[10px] text-slate-500">
                              Sent: {sentTs.date}, {sentTs.time}
                            </span>
                          )
                        )}
                        {lead.whatsappMessageId && (
                          <span className="max-w-[160px] truncate font-mono text-[10px] text-slate-400">
                            ID: {lead.whatsappMessageId}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      <div>{ts.date}</div>
                      <div className="text-[11px] text-slate-400">{ts.time}</div>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-col items-end">
                        <button
                          type="button"
                          disabled={!canSend || isSending}
                          onClick={() => onSendBrochure(lead)}
                          title={
                            !isWhatsAppEligible
                              ? WHATSAPP_INDIA_ONLY_MESSAGE
                              : !lead.consentGiven
                                ? 'WhatsApp consent is required before sending brochure'
                                : alreadySent
                                  ? 'Resend WhatsApp brochure via WaBotick'
                                  : 'Send WhatsApp brochure via WaBotick'
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            lead.whatsappStatus === 'failed'
                              ? 'bg-rose-600 text-white hover:bg-rose-700'
                              : alreadySent
                                ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                : 'bg-indigo-600 text-white hover:bg-indigo-700'
                          }`}
                        >
                          {isSending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : lead.whatsappStatus === 'failed' || alreadySent ? (
                            <RotateCw className="h-3.5 w-3.5" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {isSending
                              ? 'Sending...'
                              : lead.whatsappStatus === 'failed'
                                ? 'Retry'
                                : alreadySent
                                  ? 'Resend'
                                  : 'Send Brochure'}
                          </span>
                        </button>
                        {!isWhatsAppEligible && (
                          <span className="mt-1 max-w-[195px] text-right text-[10px] leading-tight text-amber-700">
                            {WHATSAPP_INDIA_ONLY_MESSAGE}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                  {isExpanded && hasDetails && (
                    <tr className="bg-slate-50/75">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                            <FileText className="h-3.5 w-3.5 text-indigo-600" />
                            <span>Visitor Details / Requirements</span>
                          </div>
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                            {lead.visitorDetails}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:px-5">
        <div>
          Page <span className="font-semibold text-slate-900">{query.page}</span> of{' '}
          <span className="font-semibold text-slate-900">{totalPages}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={query.page <= 1 || loading}
            onClick={() => onQueryChange({ page: query.page - 1 })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={query.page >= totalPages || loading}
            onClick={() => onQueryChange({ page: query.page + 1 })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
