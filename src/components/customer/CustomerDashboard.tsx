import React from 'react';
import { ArrowRight, CalendarClock, CreditCard, ShieldCheck, Wallet } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import type { Installment, Loan, LoanApplication, NotificationItem, PaymentRecord } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY } from '../../utils/finance';
import { InteractiveBarAreaChart, RepaymentProgressRing } from '../common/Charts';
import { StatusText } from '../common/StatusText';

export const CustomerDashboard: React.FC<{
  loans: Loan[];
  installments: Installment[];
  payments: PaymentRecord[];
  applications: LoanApplication[];
  notifications: NotificationItem[];
  onNavigate: (tab: string) => void;
}> = ({ loans, installments, payments, applications, notifications, onNavigate }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();

  const activeLoans = loans.filter((l) => l.status === 'active');
  const totalBorrowedPaisa = loans.reduce((a, l) => a + l.totalRepaymentPaisa, 0);
  const totalPaidPaisa = loans.reduce((a, l) => a + l.paidTotalPaisa, 0);
  const totalRemainingPaisa = loans.reduce((a, l) => a + l.remainingPaisa, 0);

  const nextDue = installments
    .filter((i) => i.status !== 'paid' && i.status !== 'waived')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const chartData = payments
    .filter((p) => p.status === 'verified')
    .slice(0, 8)
    .reverse()
    .map((p) => ({
      label: formatDateDDMMYYYY(p.paymentDate).slice(0, 5),
      value: p.amountPaisa,
    }));

  return (
    <div className="space-y-6">
      {/* Welcome & KYC Alert */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {userAccount?.customerCode || userAccount?.uid.slice(0, 10)}
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {lang === 'bn' ? `স্বাগতম, ${userAccount?.fullName}` : `Welcome, ${userAccount?.fullName}`}
          </h2>
          <div className="mt-1 flex items-center gap-3 text-xs">
            <span className="text-slate-500">KYC:</span>
            <StatusText status={userAccount?.kycStatus || 'not_started'} />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {userAccount?.kycStatus !== 'approved' ? (
            <button
              type="button"
              onClick={() => onNavigate('kyc')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <ShieldCheck className="w-4 h-4" />
              {lang === 'bn' ? 'KYC সম্পন্ন করুন' : 'Complete KYC'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('apply_loan')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
            >
              <span>{lang === 'bn' ? 'নতুন ঋণের আবেদন' : 'Apply for Loan'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'bn' ? 'সক্রিয় ঋণ' : 'Active Loans'}</span>
            <Wallet className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums">{activeLoans.length}</div>
          <div className="text-xs text-slate-500">{applications.length} applications</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'bn' ? 'মোট পরিশোধিত' : 'Total Paid'}</span>
            <CreditCard className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatBDT(totalPaidPaisa)}
          </div>
          <div className="text-xs text-slate-500">of {formatBDT(totalBorrowedPaisa)}</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'bn' ? 'বকেয়া ব্যালেন্স' : 'Remaining Balance'}</span>
            <CalendarClock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {formatBDT(totalRemainingPaisa)}
          </div>
          <div className="text-xs text-slate-500">{loans.length} total loans</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-1">
          <div className="text-xs text-slate-500">{lang === 'bn' ? 'পরবর্তী কিস্তি' : 'Next Installment'}</div>
          <div className="text-lg font-bold font-mono tabular-nums">
            {nextDue ? formatBDT(nextDue.remainingPaisa) : '—'}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {nextDue ? formatDateDDMMYYYY(nextDue.dueDate) : 'No upcoming due'}
          </div>
        </div>
      </div>

      {/* Progress & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 flex flex-col items-center justify-center space-y-3">
          <RepaymentProgressRing paidPaisa={totalPaidPaisa} totalPaisa={totalBorrowedPaisa} size={136} />
          <div className="text-xs text-slate-500 text-center">
            {lang === 'bn' ? 'সামগ্রিক ঋণ পরিশোধের অগ্রগতি' : 'Overall Loan Repayment Progress'}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('submit_payment')}
            className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            {lang === 'bn' ? 'কিস্তি পরিশোধ করুন' : 'Pay Installment Now'}
          </button>
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সাম্প্রতিক পরিশোধিত পেমেন্ট' : 'Verified Payment History'}
          </h3>
          <InteractiveBarAreaChart
            data={chartData}
            primaryLabel={lang === 'bn' ? 'পরিশোধিত টাকা (৳)' : 'Paid Amount (৳)'}
            accentColor="#10B981"
          />
        </div>
      </div>

      {/* Recent Notifications */}
      {notifications.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{lang === 'bn' ? 'সাম্প্রতিক বার্তা ও রিমাইন্ডার' : 'Recent Notifications'}</h3>
            <button type="button" onClick={() => onNavigate('notifications')} className="text-xs text-blue-500 hover:underline">
              View All
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {notifications.slice(0, 3).map((n) => (
              <div key={n.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                  <div className="text-slate-500 mt-0.5">{n.body}</div>
                </div>
                <span className="text-slate-400 font-mono shrink-0">{formatDateDDMMYYYY(n.createdAt as string)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
