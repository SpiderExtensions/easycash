import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Landmark,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { AppDataState } from '../../hooks/useAppData';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO } from '../../utils/finance';
import { InteractiveBarAreaChart } from '../common/Charts';

type DateRangePreset = 'today' | 'yesterday' | 'last7' | 'last30' | 'this_month' | 'prev_month' | 'all' | 'custom';

function shiftDaysISO(baseISO: string, delta: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function resolveTimestampISO(val: unknown): string {
  if (!val) return getTodayDhakaISO();
  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
  }
  return getTodayDhakaISO();
}

export const AdminDashboard: React.FC<{
  data: AppDataState;
  onNavigate: (tab: string) => void;
}> = ({ data, onNavigate }) => {
  const { lang } = useI18n();
  const todayISO = getTodayDhakaISO();

  const [preset, setPreset] = useState<DateRangePreset>('last30');
  const [customStart, setCustomStart] = useState(shiftDaysISO(todayISO, -30));
  const [customEnd, setCustomEnd] = useState(todayISO);

  const dateBounds = useMemo(() => {
    const yesterday = shiftDaysISO(todayISO, -1);
    const [y, m] = todayISO.split('-').map(Number);
    const thisMonthStart = `${y}-${String(m).padStart(2, '0')}-01`;
    const prevMonthEndDate = new Date(Date.UTC(y, m - 1, 0));
    const prevMonthStart = `${prevMonthEndDate.getUTCFullYear()}-${String(prevMonthEndDate.getUTCMonth() + 1).padStart(2, '0')}-01`;
    const prevMonthEnd = prevMonthEndDate.toISOString().slice(0, 10);

    switch (preset) {
      case 'today':
        return { start: todayISO, end: todayISO };
      case 'yesterday':
        return { start: yesterday, end: yesterday };
      case 'last7':
        return { start: shiftDaysISO(todayISO, -6), end: todayISO };
      case 'last30':
        return { start: shiftDaysISO(todayISO, -29), end: todayISO };
      case 'this_month':
        return { start: thisMonthStart, end: todayISO };
      case 'prev_month':
        return { start: prevMonthStart, end: prevMonthEnd };
      case 'custom':
        return { start: customStart || '2020-01-01', end: customEnd || todayISO };
      default:
        return { start: '2020-01-01', end: '2099-12-31' };
    }
  }, [preset, customStart, customEnd, todayISO]);

  const inRange = (iso: string) => iso >= dateBounds.start && iso <= dateBounds.end;

  // Derived real KPIs from Firestore collections
  const metrics = useMemo(() => {
    const customers = data.users.filter((u) => u.role === 'customer');
    const verifiedCustomers = customers.filter((u) => u.kycStatus === 'approved').length;
    const pendingKyc = data.kycSubmissions.filter((k) => k.status === 'pending' || k.status === 'under_review').length;
    const pendingApps = data.loanApplications.filter(
      (a) => a.status === 'submitted' || a.status === 'pending' || a.status === 'under_review' || a.status === 'disbursement_pending'
    ).length;

    const rangeLoans = data.loans.filter((l) => inRange(resolveTimestampISO(l.disbursedAt)));
    const activeLoans = data.loans.filter((l) => l.status === 'active').length;
    const completedLoans = data.loans.filter((l) => l.status === 'completed').length;

    const totalDisbursedPaisa = rangeLoans.reduce((s, l) => s + l.principalPaisa, 0);
    const totalPrincipalCollectedPaisa = data.loans.reduce((s, l) => s + l.paidPrincipalPaisa, 0);
    const totalInterestCollectedPaisa = data.loans.reduce((s, l) => s + l.paidInterestPaisa, 0);
    const outstandingPrincipalPaisa = data.loans.reduce(
      (s, l) => s + Math.max(0, l.principalPaisa - l.paidPrincipalPaisa),
      0
    );

    const verifiedPayments = data.payments.filter((p) => p.status === 'verified');
    const todaysCollectionPaisa = verifiedPayments
      .filter((p) => p.paymentDate === todayISO)
      .reduce((s, p) => s + p.amountPaisa, 0);

    const todaysDuePaisa = data.installments
      .filter((i) => i.dueDate === todayISO && i.status !== 'paid' && i.status !== 'waived')
      .reduce((s, i) => s + i.remainingPaisa, 0);

    const todaysOverduePaisa = data.installments
      .filter((i) => i.dueDate < todayISO && i.status !== 'paid' && i.status !== 'waived')
      .reduce((s, i) => s + i.remainingPaisa, 0);

    const otherIncomePaisa = data.incomeRecords
      .filter((r) => inRange(r.dateISO))
      .reduce((s, r) => s + r.amountPaisa, 0);
    const totalExpensesPaisa = data.expenseRecords
      .filter((r) => inRange(r.dateISO))
      .reduce((s, r) => s + r.amountPaisa, 0);

    const cashAccount = data.financialAccounts.find((a) => a.accountId === 'cash');
    const availableCashPaisa = cashAccount ? cashAccount.balancePaisa : 0;

    const totalEmployees = data.employees.filter((e) => e.status === 'active').length ||
      data.users.filter((u) => u.role === 'admin' || u.role === 'employee').length;
    const totalOfficers = data.users.filter((u) => u.role === 'collection_officer').length;

    return {
      totalCustomers: customers.length,
      verifiedCustomers,
      pendingKyc,
      pendingApps,
      activeLoans,
      completedLoans,
      totalDisbursedPaisa,
      totalPrincipalCollectedPaisa,
      totalInterestCollectedPaisa,
      outstandingPrincipalPaisa,
      todaysCollectionPaisa,
      todaysDuePaisa,
      todaysOverduePaisa,
      totalIncomePaisa: totalInterestCollectedPaisa + otherIncomePaisa,
      totalExpensesPaisa,
      availableCashPaisa,
      totalEmployees,
      totalOfficers,
    };
  }, [data, dateBounds, todayISO]);

  // Daily Collection & Disbursement series (last 7 active dates or last 7 days)
  const dailyCollectionChart = useMemo(() => {
    const map = new Map<string, { col: number; disb: number }>();
    for (let i = 6; i >= 0; i--) {
      const iso = shiftDaysISO(todayISO, -i);
      map.set(iso, { col: 0, disb: 0 });
    }
    for (const p of data.payments) {
      if (p.status === 'verified' && map.has(p.paymentDate)) {
        const curr = map.get(p.paymentDate)!;
        curr.col += p.amountPaisa;
      }
    }
    for (const l of data.loans) {
      const dIso = resolveTimestampISO(l.disbursedAt);
      if (map.has(dIso)) {
        const curr = map.get(dIso)!;
        curr.disb += l.principalPaisa;
      }
    }
    return Array.from(map.entries()).map(([iso, vals]) => ({
      label: formatDateDDMMYYYY(iso).slice(0, 5),
      value: vals.col,
      secondaryValue: vals.disb,
    }));
  }, [data.payments, data.loans, todayISO]);

  // Income vs Expenses by recent dates
  const incomeExpenseChart = useMemo(() => {
    const map = new Map<string, { inc: number; exp: number }>();
    for (const inc of data.incomeRecords) {
      if (!inRange(inc.dateISO)) continue;
      const key = inc.dateISO.slice(0, 7);
      const curr = map.get(key) || { inc: 0, exp: 0 };
      curr.inc += inc.amountPaisa;
      map.set(key, curr);
    }
    for (const exp of data.expenseRecords) {
      if (!inRange(exp.dateISO)) continue;
      const key = exp.dateISO.slice(0, 7);
      const curr = map.get(key) || { inc: 0, exp: 0 };
      curr.exp += exp.amountPaisa;
      map.set(key, curr);
    }
    if (map.size === 0) {
      return [
        {
          label: todayISO.slice(0, 7),
          value: metrics.totalIncomePaisa,
          secondaryValue: metrics.totalExpensesPaisa,
        },
      ];
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, vals]) => ({
        label: month,
        value: vals.inc,
        secondaryValue: vals.exp,
      }));
  }, [data.incomeRecords, data.expenseRecords, metrics.totalIncomePaisa, metrics.totalExpensesPaisa, todayISO, dateBounds]);

  const verifiedCount = data.payments.filter((p) => p.status === 'verified').length;
  const paymentSuccessRate =
    data.payments.length > 0 ? Math.round((verifiedCount / data.payments.length) * 100) : 100;

  const kpiCards = [
    { labelBn: 'মোট গ্রাহক', labelEn: 'Total Customers', value: String(metrics.totalCustomers), icon: Users, tone: 'text-blue-500', tab: 'customers' },
    { labelBn: 'যাচাইকৃত গ্রাহক', labelEn: 'Verified Customers', value: String(metrics.verifiedCustomers), icon: UserCheck, tone: 'text-emerald-500', tab: 'kyc_admin' },
    { labelBn: 'অপেক্ষমাণ KYC', labelEn: 'Pending KYC', value: String(metrics.pendingKyc), icon: Clock, tone: 'text-amber-500', tab: 'kyc_admin' },
    { labelBn: 'অপেক্ষমাণ ঋণ আবেদন', labelEn: 'Pending Loan Apps', value: String(metrics.pendingApps), icon: Clock, tone: 'text-amber-500', tab: 'loan_apps' },
    { labelBn: 'চলমান ঋণ', labelEn: 'Active Loans', value: String(metrics.activeLoans), icon: Wallet, tone: 'text-blue-500', tab: 'active_loans' },
    { labelBn: 'সমাপ্ত ঋণ', labelEn: 'Completed Loans', value: String(metrics.completedLoans), icon: CheckCircle2, tone: 'text-emerald-500', tab: 'active_loans' },
    { labelBn: 'বিতরণকৃত ঋণ', labelEn: 'Total Disbursed', value: formatBDT(metrics.totalDisbursedPaisa), icon: Banknote, tone: 'text-blue-500', tab: 'loan_apps' },
    { labelBn: 'আদায়কৃত আসল', labelEn: 'Principal Collected', value: formatBDT(metrics.totalPrincipalCollectedPaisa), icon: TrendingUp, tone: 'text-emerald-500', tab: 'ledger' },
    { labelBn: 'আদায়কৃত মুনাফা', labelEn: 'Interest Collected', value: formatBDT(metrics.totalInterestCollectedPaisa), icon: TrendingUp, tone: 'text-emerald-500', tab: 'ledger' },
    { labelBn: 'বকেয়া আসল', labelEn: 'Outstanding Principal', value: formatBDT(metrics.outstandingPrincipalPaisa), icon: Landmark, tone: 'text-slate-500', tab: 'active_loans' },
    { labelBn: 'আজকের আদায়', labelEn: "Today's Collection", value: formatBDT(metrics.todaysCollectionPaisa), icon: CalendarCheck, tone: 'text-emerald-500', tab: 'payments_admin' },
    { labelBn: 'আজকের নির্ধারিত', labelEn: "Today's Due", value: formatBDT(metrics.todaysDuePaisa), icon: Clock, tone: 'text-amber-500', tab: 'installments_admin' },
    { labelBn: 'বকেয়া (Overdue)', labelEn: "Today's Overdue", value: formatBDT(metrics.todaysOverduePaisa), icon: AlertTriangle, tone: 'text-red-500', tab: 'installments_admin' },
    { labelBn: 'মোট আয়', labelEn: 'Total Income', value: formatBDT(metrics.totalIncomePaisa), icon: TrendingUp, tone: 'text-emerald-500', tab: 'income_expense' },
    { labelBn: 'মোট ব্যয়', labelEn: 'Total Expenses', value: formatBDT(metrics.totalExpensesPaisa), icon: Banknote, tone: 'text-red-500', tab: 'income_expense' },
    { labelBn: 'উপলব্ধ ক্যাশ', labelEn: 'Available Cash', value: formatBDT(metrics.availableCashPaisa), icon: Wallet, tone: 'text-blue-500', tab: 'ledger' },
    { labelBn: 'মোট কর্মচারী', labelEn: 'Total Employees', value: String(metrics.totalEmployees), icon: Building2, tone: 'text-slate-500', tab: 'employees' },
    { labelBn: 'আদায় কর্মকর্তা', labelEn: 'Collection Officers', value: String(metrics.totalOfficers), icon: UserCheck, tone: 'text-blue-500', tab: 'officers' },
  ];

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অ্যাডমিন ও আর্থিক ড্যাশবোর্ড' : 'Executive & Operations Dashboard'}
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            {formatDateDDMMYYYY(dateBounds.start)} — {formatDateDDMMYYYY(dateBounds.end)} · Success Rate: {paymentSuccessRate}%
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as DateRangePreset)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
          >
            <option value="today">{lang === 'bn' ? 'আজ' : 'Today'}</option>
            <option value="yesterday">{lang === 'bn' ? 'গতকাল' : 'Yesterday'}</option>
            <option value="last7">{lang === 'bn' ? 'গত ৭ দিন' : 'Last 7 Days'}</option>
            <option value="last30">{lang === 'bn' ? 'গত ৩০ দিন' : 'Last 30 Days'}</option>
            <option value="this_month">{lang === 'bn' ? 'এই মাস' : 'This Month'}</option>
            <option value="prev_month">{lang === 'bn' ? 'গত মাস' : 'Previous Month'}</option>
            <option value="all">{lang === 'bn' ? 'সকল সময়' : 'All Time'}</option>
            <option value="custom">{lang === 'bn' ? 'কাস্টম তারিখ' : 'Custom Range'}</option>
          </select>

          {preset === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
              <span>–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {/* 18 Real KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.labelEn}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 hover:border-blue-500/40 transition-colors space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {lang === 'bn' ? card.labelBn : card.labelEn}
                </span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${card.tone}`} />
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                {card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'দৈনিক আদায় ও ঋণ বিতরণ (গত ৭ দিন)' : 'Daily Collection vs Loan Disbursement (7 Days)'}
          </h3>
          <InteractiveBarAreaChart
            data={dailyCollectionChart}
            primaryLabel={lang === 'bn' ? 'আদায় (৳)' : 'Collection (৳)'}
            secondaryLabel={lang === 'bn' ? 'বিতরণ (৳)' : 'Disbursed (৳)'}
            accentColor="#3B82F6"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'আয় বনাম ব্যয় সারসংক্ষেপ' : 'Income vs Expenses Overview'}
          </h3>
          <InteractiveBarAreaChart
            data={incomeExpenseChart}
            primaryLabel={lang === 'bn' ? 'মোট আয় (৳)' : 'Total Income (৳)'}
            secondaryLabel={lang === 'bn' ? 'মোট ব্যয় (৳)' : 'Expenses (৳)'}
            accentColor="#0EA5E9"
          />
        </div>
      </div>

      {/* Financial Account Balances Strip */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'অ্যাকাউন্ট অনুযায়ী ব্যালেন্স' : 'Financial Account Balances'}
          </h3>
          <button type="button" onClick={() => onNavigate('ledger')} className="text-xs text-blue-500 hover:underline">
            {lang === 'bn' ? 'লেজার দেখুন' : 'View Ledger'}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {data.financialAccounts.map((acc) => (
            <div key={acc.accountId} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/70 dark:bg-slate-900/50">
              <div className="text-[11px] text-slate-500 truncate">{acc.name}</div>
              <div className="text-base font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
                {formatBDT(acc.balancePaisa)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
