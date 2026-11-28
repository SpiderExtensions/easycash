import React from 'react';
import { AlertCircle, CheckCircle2, Clock, FileWarning, XCircle } from 'lucide-react';

const STATUS_MAP: Record<string, { label: string; tone: 'emerald' | 'amber' | 'red' | 'blue' | 'slate' }> = {
  approved: { label: 'Approved', tone: 'emerald' },
  verified: { label: 'Verified', tone: 'emerald' },
  paid: { label: 'Paid', tone: 'emerald' },
  active: { label: 'Active', tone: 'emerald' },
  completed: { label: 'Completed', tone: 'blue' },
  disbursed: { label: 'Disbursed', tone: 'emerald' },
  resolved: { label: 'Resolved', tone: 'emerald' },
  pending: { label: 'Pending', tone: 'amber' },
  pending_verification: { label: 'Pending Verification', tone: 'amber' },
  under_review: { label: 'Under Review', tone: 'blue' },
  submitted: { label: 'Submitted', tone: 'blue' },
  disbursement_pending: { label: 'Disbursement Pending', tone: 'blue' },
  partially_paid: { label: 'Partially Paid', tone: 'amber' },
  due_today: { label: 'Due Today', tone: 'amber' },
  upcoming: { label: 'Upcoming', tone: 'slate' },
  rescheduled: { label: 'Rescheduled', tone: 'blue' },
  documents_required: { label: 'Documents Required', tone: 'amber' },
  resubmission_required: { label: 'Resubmission Required', tone: 'amber' },
  correction_requested: { label: 'Correction Requested', tone: 'amber' },
  in_progress: { label: 'In Progress', tone: 'blue' },
  open: { label: 'Open', tone: 'amber' },
  rejected: { label: 'Rejected', tone: 'red' },
  overdue: { label: 'Overdue', tone: 'red' },
  defaulted: { label: 'Defaulted', tone: 'red' },
  suspended: { label: 'Suspended', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
  not_started: { label: 'Not Started', tone: 'slate' },
  incomplete: { label: 'Incomplete', tone: 'amber' },
  waived: { label: 'Waived', tone: 'slate' },
};

export const StatusText: React.FC<{ status: string }> = ({ status }) => {
  const info = STATUS_MAP[status] ?? { label: status.replace(/_/g, ' '), tone: 'slate' };

  const colorCls =
    info.tone === 'emerald'
      ? 'text-emerald-600 dark:text-emerald-400'
      : info.tone === 'amber'
        ? 'text-amber-600 dark:text-amber-400'
        : info.tone === 'red'
          ? 'text-red-600 dark:text-red-400'
          : info.tone === 'blue'
            ? 'text-blue-600 dark:text-blue-400'
            : 'text-slate-500 dark:text-slate-400';

  const Icon =
    info.tone === 'emerald'
      ? CheckCircle2
      : info.tone === 'red'
        ? XCircle
        : info.tone === 'amber'
          ? Clock
          : info.tone === 'blue'
            ? FileWarning
            : AlertCircle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorCls}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{info.label}</span>
    </span>
  );
};
