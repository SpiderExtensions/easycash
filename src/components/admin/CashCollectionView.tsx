import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Printer, Search } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { collectCashPaymentAtomic } from '../../services/firestoreService';
import type { Loan, PaymentRecord, PublicSystemConfig } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO, toPaisa } from '../../utils/finance';
import { ReceiptModal } from '../common/ReceiptModal';

export const CashCollectionView: React.FC<{
  loans: Loan[];
  payments: PaymentRecord[];
  config: PublicSystemConfig;
}> = ({ loans, payments, config }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const todayISO = getTodayDhakaISO();

  const [search, setSearch] = useState('');
  const [selectedLoanId, setSelectedLoanId] = useState('');
  const [amountBDT, setAmountBDT] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptPair, setReceiptPair] = useState<{ loan: Loan; payment: PaymentRecord } | null>(null);

  const activeLoans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return loans
      .filter((l) => l.status === 'active' && l.remainingPaisa > 0)
      .filter(
        (l) =>
          !q ||
          l.customerName.toLowerCase().includes(q) ||
          l.loanId.toLowerCase().includes(q) ||
          l.customerUid.toLowerCase().includes(q)
      );
  }, [loans, search]);

  const selectedLoan = useMemo(
    () => activeLoans.find((l) => l.loanId === selectedLoanId) || activeLoans[0] || null,
    [activeLoans, selectedLoanId]
  );

  const todaysCollections = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.provider === 'cash' &&
          p.paymentDate === todayISO &&
          (userAccount?.role === 'collection_officer' ? p.collectedByUid === userAccount.uid : true)
      ),
    [payments, todayISO, userAccount]
  );

  const todaysTotalPaisa = todaysCollections.reduce((s, p) => s + p.amountPaisa, 0);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan || !userAccount) return;
    const paisa = toPaisa(amountBDT);
    if (paisa <= 0) {
      setError(lang === 'bn' ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid collection amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const record = await collectCashPaymentAtomic({
        loanId: selectedLoan.loanId,
        customerUid: selectedLoan.customerUid,
        customerName: selectedLoan.customerName,
        amountPaisa: paisa,
        collectorUid: userAccount.uid,
        collectorRole: userAccount.role,
      });
      setAmountBDT('');
      setReceiptPair({ loan: { ...selectedLoan, remainingPaisa: Math.max(0, selectedLoan.remainingPaisa - paisa) }, payment: record });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cash collection failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'মাঠ পর্যায়ে নগদ কিস্তি আদায়' : 'Field Cash Collection & Receipt'}
          </h2>
          <p className="text-xs text-slate-500">
            Confirmed cash collections are locked permanently for audit integrity (immutable after save)
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2 text-xs">
          <span className="text-slate-600 dark:text-slate-300">Today&apos;s Cash Collected: </span>
          <strong className="font-mono text-emerald-700 dark:text-emerald-300">{formatBDT(todaysTotalPaisa)}</strong>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'গ্রাহকের নাম বা ঋণ আইডি...' : 'Search customer or Loan ID...'}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>

          <form onSubmit={handleCollect} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Select Active Loan</label>
              <select
                value={selectedLoan?.loanId || ''}
                onChange={(e) => setSelectedLoanId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                {activeLoans.length === 0 ? (
                  <option value="">No active loans matching search</option>
                ) : (
                  activeLoans.map((l) => (
                    <option key={l.loanId} value={l.loanId}>
                      {l.customerName} — {l.loanId} (Bal: {formatBDT(l.remainingPaisa)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedLoan && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer:</span>
                  <span className="font-sans font-semibold">{selectedLoan.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Remaining Balance:</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {formatBDT(selectedLoan.remainingPaisa)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Installments Paid:</span>
                  <span>{selectedLoan.completedInstallments}/{selectedLoan.installmentCount}</span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {lang === 'bn' ? 'নগদ আদায়ের পরিমাণ (৳)' : 'Collected Cash Amount (৳)'}
              </label>
              <input
                type="number"
                min="1"
                value={amountBDT}
                onChange={(e) => setAmountBDT(e.target.value)}
                placeholder="e.g. 2350"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-mono font-bold"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !selectedLoan}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              <Banknote className="w-4 h-4" />
              <span>{busy ? 'Confirming...' : 'Confirm Cash Collection & Generate Receipt'}</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold flex justify-between">
            <span>Today&apos;s Confirmed Cash Receipts ({todaysCollections.length})</span>
            <span className="font-mono text-slate-500">{formatDateDDMMYYYY(todayISO)}</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
            {todaysCollections.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">No cash collections recorded today</div>
            ) : (
              todaysCollections.map((p) => {
                const ln = loans.find((l) => l.loanId === p.loanId);
                return (
                  <div key={p.paymentRefId} className="p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="font-semibold text-slate-900 dark:text-white">{p.customerName}</span>
                        <span className="font-mono text-slate-400">{p.receiptNumber || p.paymentRefId}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">Loan: {p.loanId}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {formatBDT(p.amountPaisa)}
                      </span>
                      {ln && (
                        <button
                          type="button"
                          onClick={() => setReceiptPair({ loan: ln, payment: p })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Printer className="w-3 h-3" />
                          Receipt
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {receiptPair && (
        <ReceiptModal
          kind="payment_receipt"
          config={config}
          loan={receiptPair.loan}
          payment={receiptPair.payment}
          collectedByName={userAccount?.fullName}
          onClose={() => setReceiptPair(null)}
        />
      )}
    </div>
  );
};
