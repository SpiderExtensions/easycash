import React, { useState } from 'react';
import { Bell, BellRing, Check, Clock, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { markNotificationRead, sendDueRemindersBatch } from '../../services/firestoreService';
import type { Installment, NotificationItem } from '../../types/models';
import { formatDateDDMMYYYY } from '../../utils/finance';

export const NotificationsView: React.FC<{
  notifications: NotificationItem[];
  installments: Installment[];
}> = ({ notifications, installments }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [permState, setPermState] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const isStaff =
    userAccount?.role === 'super_admin' ||
    userAccount?.role === 'admin' ||
    userAccount?.role === 'employee' ||
    userAccount?.role === 'collection_officer';

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setPermState(perm);
    if (perm === 'granted') {
      new Notification('Easy Cash Wallet (ক্ষুদ্র প্রেরণা)', {
        body: lang === 'bn'
          ? 'কিস্তির সময়সূচি ও পেমেন্ট নোটিফিকেশন চালু হয়েছে।'
          : 'Installment due reminders and payment notifications enabled.',
        icon: '/pwa-192x192.png',
      });
    }
  };

  const handleSnooze = async (id: string, hours: number) => {
    const until = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    await markNotificationRead(id, false, until);
  };

  const handleDispatchDueReminders = async () => {
    if (!userAccount) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const count = await sendDueRemindersBatch(installments, userAccount.uid, userAccount.role);
      setStatusMsg(
        lang === 'bn'
          ? `${count}টি বকেয়া/নির্ধারিত কিস্তির রিমাইন্ডার পাঠানো হয়েছে।`
          : `Dispatched ${count} due/overdue installment reminders.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to dispatch reminders');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'নোটিফিকেশন ও কিস্তি রিমাইন্ডার' : 'Notifications & Installment Reminders'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn'
              ? 'কিস্তির তারিখ, অনুমোদন ও পেমেন্ট যাচাইকরণের সকল সতর্কতা'
              : 'Alerts for installment due dates, KYC decisions, and payment confirmations'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permState !== 'granted' && permState !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableBrowserAlerts}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <BellRing className="w-3.5 h-3.5 text-blue-500" />
              <span>{lang === 'bn' ? 'ব্রাউজার অ্যালার্ট চালু করুন' : 'Enable Browser Alerts'}</span>
            </button>
          )}

          {isStaff && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDispatchDueReminders}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{busy ? 'Sending...' : lang === 'bn' ? 'বকেয়া রিমাইন্ডার পাঠান' : 'Dispatch Due Reminders'}</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
          {statusMsg}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] divide-y divide-slate-200 dark:divide-slate-800">
        {notifications.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <Bell className="w-6 h-6 text-slate-400" />
            <span>{lang === 'bn' ? 'এখনো কোনো নোটিফিকেশন নেই' : 'No notifications yet'}</span>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                !n.read ? 'bg-blue-50/40 dark:bg-blue-950/15' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</span>
                  <span className="text-[11px] uppercase font-mono text-slate-400">{n.category}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                <div className="text-[11px] font-mono text-slate-400">
                  {formatDateDDMMYYYY(n.createdAt as string)}
                  {n.snoozedUntil ? ` · Snoozed until ${formatDateDDMMYYYY(n.snoozedUntil)}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id, true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Check className="w-3 h-3" />
                    {lang === 'bn' ? 'পঠিত' : 'Mark Read'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSnooze(n.id, 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Clock className="w-3 h-3" />
                  1h Snooze
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(n.id, 24)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Clock className="w-3 h-3" />
                  24h
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
