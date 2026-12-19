import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  LogOut,
  ShieldAlert,
  Wifi,
  X,
} from 'lucide-react';
import { AnalyticsView } from './components/AnalyticsView';
import { CreatifLogo } from './components/CreatifLogo';
import { LeadTable } from './components/LeadTable';
import { LoginPage } from './components/LoginPage';
import { StatsCards } from './components/StatsCards';
import { VisitorForm } from './components/VisitorForm';
import { AUTHORIZED_STAFF_EMAIL, supabase, WHATSAPP_TEMPLATE_NAME } from './lib/supabase';
import {
  computeLeadStats,
  fetchAllLeadsForAnalytics,
  fetchVisitorLeads,
  sendBrochureToLead,
  subscribeToVisitorLeads,
} from './services/leadsService';
import type { LeadQueryParams, VisitorLead } from './types/lead';
import { downloadLeadsCsv } from './utils/csvExport';
import { isIndianWhatsAppEligible, WHATSAPP_INDIA_ONLY_MESSAGE } from './utils/phone';

type ActiveTab = 'desk' | 'analytics';

interface BannerFeedback {
  type: 'success' | 'warning' | 'error';
  text: string;
}

interface HealthStatus {
  checked: boolean;
  wabotickConfigured: boolean;
  missingWaBotickEnv: string[];
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('desk');

  const [leads, setLeads] = useState<VisitorLead[]>([]);
  const [allLeads, setAllLeads] = useState<VisitorLead[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [sendingLeadId, setSendingLeadId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerFeedback | null>(null);
  const [health, setHealth] = useState<HealthStatus>({
    checked: false,
    wabotickConfigured: true,
    missingWaBotickEnv: [],
  });

  const [query, setQuery] = useState<LeadQueryParams>({
    search: '',
    status: 'all',
    consentFilter: 'all',
    dateRange: 'all',
    page: 1,
    pageSize: 10,
  });

  // Auth listener
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const staffEmail = session?.user?.email?.toLowerCase() || '';
  const isAuthorizedStaff = Boolean(session && staffEmail === AUTHORIZED_STAFF_EMAIL);

  const loadData = useCallback(async () => {
    if (!isAuthorizedStaff) return;
    setLoading(true);
    try {
      const [pageResult, analyticsRows] = await Promise.all([
        fetchVisitorLeads(query),
        fetchAllLeadsForAnalytics(),
      ]);
      setLeads(pageResult.leads);
      setTotalCount(pageResult.totalCount);
      setAllLeads(analyticsRows);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to fetch visitor leads.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAuthorizedStaff, query]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Realtime sync for webhook status changes (delivered / read / failed)
  useEffect(() => {
    if (!isAuthorizedStaff) return;
    return subscribeToVisitorLeads(() => {
      void loadData();
    });
  }, [isAuthorizedStaff, loadData]);

  // Check server-side WaBotick configuration readiness (non-blocking)
  useEffect(() => {
    if (!isAuthorizedStaff) return;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.wabotickConfigured === 'boolean') {
          setHealth({
            checked: true,
            wabotickConfigured: data.wabotickConfigured,
            missingWaBotickEnv: Array.isArray(data.missingWaBotickEnv) ? data.missingWaBotickEnv : [],
          });
        }
      })
      .catch(() => {
        // Local Vite dev without serverless API running
      });
  }, [isAuthorizedStaff]);

  const stats = useMemo(() => computeLeadStats(allLeads), [allLeads]);

  const handleQueryChange = (patch: Partial<LeadQueryParams>) => {
    setQuery((prev) => ({ ...prev, ...patch }));
  };

  const handleLeadCreated = (
    _lead: VisitorLead,
    feedback?: { type: 'success' | 'warning' | 'error'; text: string },
  ) => {
    if (feedback) {
      setBanner(feedback);
    }
    setQuery((prev) => ({ ...prev, page: 1 }));
    void loadData();
  };

  const handleSendBrochure = async (lead: VisitorLead) => {
    if (!isIndianWhatsAppEligible(lead.mobileNumber)) {
      setBanner({
        type: 'warning',
        text: WHATSAPP_INDIA_ONLY_MESSAGE,
      });
      return;
    }

    setSendingLeadId(lead.id);
    setBanner(null);
    try {
      const result = await sendBrochureToLead(lead.id, lead.mobileNumber);
      if (result.ok) {
        setBanner({
          type: 'success',
          text: `Brochure dispatched to ${lead.visitorName} (${lead.mobileNumber}) via template ${WHATSAPP_TEMPLATE_NAME}.`,
        });
      } else {
        setBanner({
          type: 'error',
          text: `Brochure dispatch failed for ${lead.visitorName}: ${result.error ?? 'Unknown error'}`,
        });
      }
      await loadData();
    } finally {
      setSendingLeadId(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const exportRows = await fetchAllLeadsForAnalytics({
        search: query.search,
        status: query.status,
        consentFilter: query.consentFilter,
        dateRange: query.dateRange,
      });
      downloadLeadsCsv(exportRows);
      setBanner({
        type: 'success',
        text: `Exported ${exportRows.length} visitor lead(s) to Excel-compatible CSV.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to export CSV.',
      });
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setLeads([]);
    setAllLeads([]);
    setBanner(null);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
        Verifying Creatif staff session...
      </div>
    );
  }

  if (!session) {
    return <LoginPage />;
  }

  if (!isAuthorizedStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-7 text-center shadow-sm">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-600" />
          <h1 className="font-display text-xl font-bold text-slate-900">Unauthorized Account</h1>
          <p className="mt-2 text-sm text-slate-600">
            Signed in as <span className="font-semibold">{staffEmail}</span>. Existing Supabase RLS policies restrict
            visitor lead access strictly to <span className="font-semibold">{AUTHORIZED_STAFF_EMAIL}</span>.
          </p>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <CreatifLogo />

          <nav className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('desk')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'desk'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Visitor Desk</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'analytics'
                  ? 'bg-white text-indigo-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 md:inline-flex">
              <Wifi className="h-3 w-3" />
              <span>{staffEmail}</span>
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {health.checked && !health.wabotickConfigured && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Server-side WaBotick variables required:</span>{' '}
              Configure <code className="rounded bg-amber-100 px-1">{health.missingWaBotickEnv.join(', ')}</code> in
              server environment variables before dispatching WhatsApp brochures. Visitor registration and CSV export
              remain fully operational.
            </div>
          </div>
        )}

        {banner && (
          <div
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : banner.type === 'warning'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="rounded p-0.5 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <StatsCards stats={stats} />

        {activeTab === 'desk' ? (
          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
            <div className="xl:col-span-4">
              <VisitorForm onLeadCreated={handleLeadCreated} />
            </div>
            <div className="xl:col-span-8">
              <LeadTable
                leads={leads}
                totalCount={totalCount}
                loading={loading}
                sendingLeadId={sendingLeadId}
                query={query}
                exporting={exporting}
                onQueryChange={handleQueryChange}
                onSendBrochure={(lead) => void handleSendBrochure(lead)}
                onExportCsv={() => void handleExportCsv()}
                onRefresh={() => void loadData()}
              />
            </div>
          </div>
        ) : (
          <AnalyticsView leads={allLeads} stats={stats} />
        )}
      </main>
    </div>
  );
}

export default App;
