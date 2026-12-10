import React from 'react';
import { AlertCircle, CheckCheck, Clock, Eye, Send, Users } from 'lucide-react';
import type { LeadStats } from '../types/lead';

interface StatsCardsProps {
  stats: LeadStats;
}

export const StatsCards: React.FC<StatsCardsProps> = ({ stats }) => {
  const cards = [
    {
      label: 'Total Visitors',
      value: stats.total,
      sub: `${stats.todayCount} registered today`,
      icon: Users,
      accent: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Pending Dispatch',
      value: stats.pending,
      sub: 'Awaiting WhatsApp send',
      icon: Clock,
      accent: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Sent & Delivered',
      value: stats.sent + stats.delivered,
      sub: `${stats.sent} sent · ${stats.delivered} delivered`,
      icon: CheckCheck,
      accent: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Read by Visitors',
      value: stats.read,
      sub: `${stats.readRate}% read rate`,
      icon: Eye,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Delivery Success / Failed',
      value: `${stats.deliveryRate}%`,
      sub: `${stats.failed} failed`,
      icon: stats.failed > 0 ? AlertCircle : Send,
      accent: stats.failed > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {card.value}
                </p>
              </div>
              <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">{card.sub}</p>
          </div>
        );
      })}
    </div>
  );
};
