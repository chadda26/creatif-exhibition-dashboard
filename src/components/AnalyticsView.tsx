import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Building2, TrendingUp } from 'lucide-react';
import type { LeadStats, VisitorLead, WhatsAppStatus } from '../types/lead';

interface AnalyticsViewProps {
  leads: VisitorLead[];
  stats: LeadStats;
}

const STATUS_COLORS: Record<WhatsAppStatus, string> = {
  pending: '#f59e0b',
  sent: '#0ea5e9',
  delivered: '#6366f1',
  read: '#10b981',
  failed: '#f43f5e',
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ leads, stats }) => {
  const dailyTrend = useMemo(() => {
    const counts = new Map<string, { day: string; visitors: number; reached: number }>();

    for (let i = 13; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      counts.set(key, { day: label, visitors: 0, reached: 0 });
    }

    for (const lead of leads) {
      const parsed = new Date(lead.createdAt);
      if (Number.isNaN(parsed.getTime())) continue;
      const key = parsed.toISOString().slice(0, 10);
      const bucket = counts.get(key);
      if (bucket) {
        bucket.visitors += 1;
        if (
          lead.whatsappStatus === 'sent' ||
          lead.whatsappStatus === 'delivered' ||
          lead.whatsappStatus === 'read'
        ) {
          bucket.reached += 1;
        }
      }
    }

    return Array.from(counts.values());
  }, [leads]);

  const statusDistribution = useMemo(() => {
    const raw: { name: string; key: WhatsAppStatus; value: number }[] = [
      { name: 'Pending', key: 'pending', value: stats.pending },
      { name: 'Sent', key: 'sent', value: stats.sent },
      { name: 'Delivered', key: 'delivered', value: stats.delivered },
      { name: 'Read', key: 'read', value: stats.read },
      { name: 'Failed', key: 'failed', value: stats.failed },
    ];
    return raw.filter((item) => item.value > 0);
  }, [stats]);

  const topCompanies = useMemo(() => {
    const map = new Map<string, number>();
    for (const lead of leads) {
      const company = lead.companyName.trim();
      if (!company || company === '—') continue;
      map.set(company, (map.get(company) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([company, visitors]) => ({
        company: company.length > 22 ? `${company.slice(0, 20)}…` : company,
        visitors,
      }));
  }, [leads]);

  if (leads.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
        <BarChart3 className="mx-auto mb-3 h-8 w-8 text-slate-400" />
        <h3 className="font-display text-lg font-bold text-slate-900">No analytics data yet</h3>
        <p className="mt-1 text-sm text-slate-500">
          Register exhibition visitors in the Visitor Desk to populate real-time charts and delivery metrics.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Daily Registration & Dispatch Trend */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              14-Day Visitor &amp; Brochure Trend
            </h3>
            <p className="text-xs text-slate-500">Daily registrations compared against confirmed WhatsApp dispatches</p>
          </div>
          <TrendingUp className="h-4 w-4 text-indigo-600" />
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailyTrend} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="creatifVisitors" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="creatifReached" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="visitors"
                name="Registered Visitors"
                stroke="#4f46e5"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#creatifVisitors)"
              />
              <Area
                type="monotone"
                dataKey="reached"
                name="Brochures Dispatched"
                stroke="#10b981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#creatifReached)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* WhatsApp Status Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
        <div className="mb-4">
          <h3 className="font-display text-base font-bold text-slate-900">WhatsApp Status Breakdown</h3>
          <p className="text-xs text-slate-500">Live distribution across WaBotick lifecycle stages</p>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius={56}
                outerRadius={86}
                paddingAngle={3}
              >
                {statusDistribution.map((entry) => (
                  <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Visiting Companies */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-12">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">Top Visiting Companies</h3>
            <p className="text-xs text-slate-500">Organizations with the highest booth visitor count</p>
          </div>
          <Building2 className="h-4 w-4 text-indigo-600" />
        </div>
        {topCompanies.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">No company records available yet.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topCompanies} margin={{ top: 6, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="company" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="visitors" name="Visitors" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
