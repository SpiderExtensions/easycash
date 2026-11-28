import React, { useMemo, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { rescheduleInstallment } from '../../services/firestoreService';
import type { Installment, Loan } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const InstallmentManagementView: React.FC<{
  installments: Installment[];
  loans: Loan[];
}> = ({ installments, loans }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const todayISO = getTodayDhakaISO();

  const [filter, setFilter] = useState<'all' | 'due_today' | 'overdue' | 'upcoming' | 'paid'>('all');
  const [rescheduleTarget, setRescheduleTarget] = useState<Installment | null>(null);
  const [newDueDate, setNewDueDate] = useState(todayISO);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loanMap = useMemo(() => {
    const map = new Map<string, Loan>();
    for (const l of loans) map.set(l.loanId, l);
    return map;
  }, [loans]);

  const enriched = useMemo(() => {
    return installments.map((inst) => {
      let computedStatus = inst.status;
      if (inst.status !== 'paid' && inst.status !== 'waived') {
        if (inst.dueDate < todayISO) computedStatus = 'overdue';
        else if (inst.dueDate === todayISO) computedStatus = 'due_today';
      }
      return { ...inst, computedStatus };
    });
  }, [installments, todayISO]);

  const filtered = useMemo(() => {
    return enriched
      .filter((i) => {
        if (filter === 'all') return true;
        if (filter === 'overdue') return i.computedStatus === 'overdue';
        if (filter === 'due_today') return i.computedStatus === 'due_today';
        if (filter === 'paid') return i.status === 'paid';
        return i.status !== 'paid' && i.dueDate > todayISO;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [enriched, filter, todayISO]);

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget || !userAccount) return;
    if (!reason.trim()) {
      setFeedback('A documented reason is required to reschedule a due date.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await rescheduleInstallment({
        installmentId: rescheduleTarget.id,
        newDueDate,
        reason: reason.trim(),
        actorUid: userAccount.uid,
        actorRole: userAccount.role,
      });
      setFeedback(`Installment #${rescheduleTarget.installmentNumber} rescheduled to ${formatDateDDMMYYYY(newDueDate)}.`);
      setRescheduleTarget(null);
      setReason('');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Reschedule failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'কিস্তি ও সময়সূচি ব্যবস্থাপনা' : 'Installment & Schedule Tracker'}
          </h2>
          <p className="text-xs text-slate-500">
            Track Due Today, Overdue, Upcoming, and Paid installments with auditable rescheduling
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', 'overdue', 'due_today', 'upcoming', 'paid'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize whitespace-nowrap ${
                filter === tab
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      {rescheduleTarget && (
        <form
          onSubmit={handleReschedule}
          className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-5 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <CalendarClock className="w-4 h-4 text-blue-500" />
            <span>
              Reschedule {rescheduleTarget.loanId} · Installment #{rescheduleTarget.installmentNumber}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            />
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mandatory reason for rescheduling..."
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              {busy ? 'Saving...' : 'Confirm Reschedule'}
            </button>
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-3 px-4">Loan ID</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Inst #</th>
              <th className="py-3 px-4">Due Date</th>
              <th className="py-3 px-4 text-right">Due Amount</th>
              <th className="py-3 px-4 text-right">Remaining</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">No installments match this filter</td>
              </tr>
            ) : (
              filtered.map((inst) => {
                const loan = loanMap.get(inst.loanId);
                return (
                  <tr key={inst.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-4 font-mono font-semibold">{inst.loanId}</td>
                    <td className="py-3 px-4">{loan?.customerName || inst.customerUid.slice(0, 10)}</td>
                    <td className="py-3 px-4 font-mono">#{inst.installmentNumber}</td>
                    <td className="py-3 px-4 font-mono">{formatDateDDMMYYYY(inst.dueDate)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(inst.duePaisa)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatBDT(inst.remainingPaisa)}
                    </td>
                    <td className="py-3 px-4"><StatusText status={inst.computedStatus} /></td>
                    <td className="py-3 px-4 text-right">
                      {inst.status !== 'paid' && inst.status !== 'waived' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleTarget(inst);
                            setNewDueDate(inst.dueDate);
                          }}
                          className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          Reschedule
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
