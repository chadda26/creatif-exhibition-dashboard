import React from 'react';
import { AlertCircle, Check, CheckCheck, Clock, Eye } from 'lucide-react';
import type { WhatsAppStatus } from '../types/lead';

const STATUS_META: Record<
  WhatsAppStatus,
  {
    label: string;
    classes: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pending: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: Clock,
  },
  sent: {
    label: 'Sent',
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: Check,
  },
  delivered: {
    label: 'Delivered',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: CheckCheck,
  },
  read: {
    label: 'Read',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: Eye,
  },
  failed: {
    label: 'Failed',
    classes: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: AlertCircle,
  },
};

interface StatusBadgeProps {
  status: WhatsAppStatus;
  errorTitle?: string | null;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, errorTitle }) => {
  const meta = STATUS_META[status] ?? STATUS_META.pending;
  const Icon = meta.icon;

  return (
    <span
      title={status === 'failed' && errorTitle ? errorTitle : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
};
