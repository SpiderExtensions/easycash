import React, { useMemo, useState } from 'react';
import { BookOpen, PlusCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { recordIncomeOrExpenseAtomic } from '../../services/firestoreService';
import type { FinancialAccount, IncomeExpenseRecord, LedgerEntry } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO, toPaisa } from '../../utils/finance';

export const AccountingLedgerView: React.FC<{
  mode: 'income_expense' | 'ledger';
  accounts: FinancialAccount[];
  ledgerEntries: LedgerEntry[];
  incomeRecords: IncomeExpenseRecord[];
  expenseRecords: IncomeExpenseRecord[];
}> = ({ mode, accounts, ledgerEntries, incomeRecords, expenseRecords }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();

  const [kind, setKind] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('office_rent');
  const [accountId, setAccountId] = useState<'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket'>('cash');
  const [amountBDT, setAmountBDT] = useState('');
  const [description, setDescription] = useState('');
  const [dateISO, setDateISO] = useState(getTodayDhakaISO());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [entryFilter, setEntryFilter] = useState<string>('all');

  const filteredLedger = useMemo(() => {
    if (entryFilter === 'all') return ledgerEntries;
    return ledgerEntries.filter((e) => e.entryType === entryFilter);
  }, [ledgerEntries, entryFilter]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    const paisa = toPaisa(amountBDT);
    if (paisa <= 0 || !description.trim()) {
      setFeedback('Enter a valid amount and description.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await recordIncomeOrExpenseAtomic({
        kind,
        category,
        accountId,
        amountPaisa: paisa,
        description: description.trim(),
        dateISO,
        branchId: userAccount.branchId || 'HQ_DHAKA',
        actorUid: userAccount.uid,
        actorRole: userAccount.role,
      });
      setAmountBDT('');
      setDescription('');
      setFeedback(`Recorded ${kind} entry atomically in double-entry ledger.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to record entry');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {mode === 'income_expense'
            ? lang === 'bn' ? 'আয় ও ব্যয় ব্যবস্থাপনা' : 'Income & Operating Expense Ledger'
            : lang === 'bn' ? 'ডাবল-এন্ট্রি আর্থিক লেজার' : 'Double-Entry General Ledger'}
        </h2>
        <p className="text-xs text-slate-500">
          Principal disbursements, principal recoveries, interest revenue, and operating expenses are tracked strictly separately.
        </p>
      </div>

      {/* Account Balances */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {accounts.map((acc) => (
          <div
            key={acc.accountId}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4"
          >
            <div className="text-[11px] text-slate-500 truncate">{acc.name}</div>
            <div className="text-lg font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-white">
              {formatBDT(acc.balancePaisa)}
            </div>
          </div>
        ))}
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      {mode === 'income_expense' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRecord}
            className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <PlusCircle className="w-4 h-4 text-blue-500" />
              <span>{lang === 'bn' ? 'নতুন আয়/ব্যয় এন্ট্রি' : 'Record Income or Expense'}</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setKind('income');
                  setCategory('service_fee');
                }}
                className={`py-2 rounded-lg text-xs font-semibold border ${
                  kind === 'income'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Income / Capital Inflow
              </button>
              <button
                type="button"
                onClick={() => {
                  setKind('expense');
                  setCategory('office_rent');
                }}
                className={`py-2 rounded-lg text-xs font-semibold border ${
                  kind === 'expense'
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Operating Expense
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  {kind === 'income' ? (
                    <>
                      <option value="service_fee">Service / Processing Fee</option>
                      <option value="late_fee">Late Payment Fee</option>
                      <option value="capital_deposit">Owner / Capital Deposit</option>
                      <option value="other_income">Other Income</option>
                    </>
                  ) : (
                    <>
                      <option value="office_rent">Office Rent</option>
                      <option value="staff_salary">Staff Salary</option>
                      <option value="field_transport">Field Transport / Fuel</option>
                      <option value="utilities_internet">Utilities & Internet</option>
                      <option value="printing_stationery">Printing & Stationery</option>
                      <option value="other_expense">Other Expense</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Account</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value as 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="cash">Cash in Hand</option>
                  <option value="bank">Bank Account</option>
                  <option value="bkash">bKash Wallet</option>
                  <option value="nagad">Nagad Wallet</option>
                  <option value="rocket">Rocket Wallet</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Amount (BDT)</label>
                <input
                  type="number"
                  min="1"
                  value={amountBDT}
                  onChange={(e) => setAmountBDT(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={dateISO}
                  onChange={(e) => setDateISO(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Description / Voucher Note</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Voucher reference or memo..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? 'Posting...' : 'Post to Account & Ledger'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
                Recent Income ({incomeRecords.length}) & Expenses ({expenseRecords.length})
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
                {[...incomeRecords, ...expenseRecords]
                  .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
                  .map((rec) => (
                    <div key={rec.recordId} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {rec.description}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {rec.recordId} · {rec.category.replace(/_/g, ' ')} · {rec.accountId} · {formatDateDDMMYYYY(rec.dateISO)}
                        </div>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          rec.kind === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {rec.kind === 'income' ? '+' : '-'} {formatBDT(rec.amountPaisa)}
                      </span>
                    </div>
                  ))}
                {incomeRecords.length === 0 && expenseRecords.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-500">No income or expense records yet</div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <BookOpen className="w-4 h-4 text-blue-500" />
              <span>Immutable Double-Entry Ledger ({filteredLedger.length})</span>
            </div>
            <select
              value={entryFilter}
              onChange={(e) => setEntryFilter(e.target.value)}
              className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            >
              <option value="all">All Types</option>
              <option value="disbursement">Disbursement</option>
              <option value="principal_recovery">Principal Recovery</option>
              <option value="interest_income">Interest Income</option>
              <option value="other_income">Other Income</option>
              <option value="operating_expense">Operating Expense</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Entry ID</th>
                  <th className="py-3 px-4">Ref</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Debit Account</th>
                  <th className="py-3 px-4">Credit Account</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">No ledger entries posted yet</td>
                  </tr>
                ) : (
                  filteredLedger.map((entry) => (
                    <tr key={entry.entryId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono font-semibold">{entry.entryId}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{entry.referenceId}</td>
                      <td className="py-3 px-4 font-mono uppercase text-[11px]">{entry.entryType.replace(/_/g, ' ')}</td>
                      <td className="py-3 px-4 font-mono">{entry.debitAccount}</td>
                      <td className="py-3 px-4 font-mono">{entry.creditAccount}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{entry.description}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{formatBDT(entry.amountPaisa)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
