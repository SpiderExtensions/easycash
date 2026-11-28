import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Printer, Send, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { uploadFileToStorage } from '../../lib/firebase';
import { submitCustomerPaymentAtomic } from '../../services/firestoreService';
import type { Installment, Loan, PaymentRecord, PublicSystemConfig } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO, toPaisa } from '../../utils/finance';
import { RepaymentProgressRing } from '../common/Charts';
import { ReceiptModal, type ReceiptDocumentKind } from '../common/ReceiptModal';
import { StatusText } from '../common/StatusText';

export const MyLoansView: React.FC<{
  loans: Loan[];
  installments: Installment[];
  payments: PaymentRecord[];
  config: PublicSystemConfig;
  defaultShowPayment?: boolean;
}> = ({ loans, installments, payments, config, defaultShowPayment = false }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const [selectedLoanId, setSelectedLoanId] = useState<string>(loans[0]?.loanId || '');
  const activeLoan = useMemo(
    () => loans.find((l) => l.loanId === selectedLoanId) || loans[0] || null,
    [loans, selectedLoanId]
  );

  // Payment Form
  const [provider, setProvider] = useState<'bkash' | 'nagad' | 'rocket'>('bkash');
  const [amountBDT, setAmountBDT] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayDhakaISO());
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  const [receiptState, setReceiptState] = useState<{
    kind: ReceiptDocumentKind;
    loan: Loan;
    payment?: PaymentRecord;
  } | null>(null);

  const loanInstallments = useMemo(
    () =>
      activeLoan
        ? installments
            .filter((i) => i.loanId === activeLoan.loanId)
            .sort((a, b) => a.installmentNumber - b.installmentNumber)
        : [],
    [installments, activeLoan]
  );

  const nextInstallment = loanInstallments.find((i) => i.status !== 'paid' && i.status !== 'waived');
  const providerCfg = config.paymentProviders[provider];

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !activeLoan) return;
    setPayError(null);
    setPaySuccess(null);

    const amountPaisa = toPaisa(amountBDT);
    if (amountPaisa <= 0) {
      setPayError('Enter a valid payment amount.');
      return;
    }
    if (transactionId.trim().length < 4) {
      setPayError('Enter the Transaction ID (TrxID) from your payment app.');
      return;
    }

    setBusy(true);
    try {
      let screenshotUrl: string | undefined;
      if (screenshotFile) {
        screenshotUrl = await uploadFileToStorage(
          `payments/${userAccount.uid}/${Date.now()}_${screenshotFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
          screenshotFile
        );
      }

      const refId = await submitCustomerPaymentAtomic({
        loanId: activeLoan.loanId,
        installmentId: nextInstallment?.id,
        installmentNumber: nextInstallment?.installmentNumber,
        customerUid: userAccount.uid,
        customerName: userAccount.fullName,
        provider,
        amountPaisa,
        transactionId: transactionId.trim(),
        paymentDate,
        screenshotUrl,
      });

      setPaySuccess(
        lang === 'bn'
          ? `পেমেন্ট রেফারেন্স ${refId} জমা হয়েছে (যাচাই অপেক্ষমাণ)। অনুমোদনের পর ব্যালেন্স আপডেট হবে।`
          : `Payment ${refId} submitted with status Pending Verification. An administrator will verify the transaction.`
      );
      setTransactionId('');
      setAmountBDT('');
      setScreenshotFile(null);
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_TX_ID') {
        setPayError(
          lang === 'bn'
            ? 'এই Transaction ID ইতিমধ্যে ব্যবহার করা হয়েছে। ডুপ্লিকেট লেনদেন গ্রহণযোগ্য নয়।'
            : 'Duplicate Transaction ID detected. This TrxID has already been submitted.'
        );
      } else {
        setPayError(err instanceof Error ? err.message : 'Payment submission failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loans.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-10 text-center space-y-2">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          {lang === 'bn' ? 'কোনো সক্রিয় বা সমাপ্ত ঋণ নেই' : 'No Active or Completed Loans Yet'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {lang === 'bn' ? 'আপনার ঋণ অনুমোদিত ও বিতরণ হলে এখানে কিস্তির তালিকা দেখা যাবে।' : 'Once your loan application is approved and disbursed, your schedule will appear here.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Loan Selector if multiple */}
      {loans.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {loans.map((l) => (
            <button
              key={l.loanId}
              type="button"
              onClick={() => setSelectedLoanId(l.loanId)}
              className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors ${
                activeLoan?.loanId === l.loanId
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] text-slate-700 dark:text-slate-300'
              }`}
            >
              {l.loanId} · {formatBDT(l.remainingPaisa)}
            </button>
          ))}
        </div>
      )}

      {activeLoan && (
        <>
          {/* Progress & Summary Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-3 flex justify-center">
              <RepaymentProgressRing paidPaisa={activeLoan.paidTotalPaisa} totalPaisa={activeLoan.totalRepaymentPaisa} size={124} />
            </div>
            <div className="md:col-span-9 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-slate-500">{activeLoan.loanId}</div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white capitalize">
                    {activeLoan.category} Loan · <StatusText status={activeLoan.status} />
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setReceiptState({ kind: 'loan_agreement', loan: activeLoan })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Agreement
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptState({ kind: 'no_dues', loan: activeLoan })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    No Dues Cert
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 font-mono tabular-nums">
                <div>
                  <div className="text-xs font-sans text-slate-500">Total Loan</div>
                  <div className="text-sm font-bold">{formatBDT(activeLoan.totalRepaymentPaisa)}</div>
                </div>
                <div>
                  <div className="text-xs font-sans text-slate-500">Total Paid</div>
                  <div className="text-sm font-bold text-emerald-500">{formatBDT(activeLoan.paidTotalPaisa)}</div>
                </div>
                <div>
                  <div className="text-xs font-sans text-slate-500">Remaining</div>
                  <div className="text-sm font-bold text-amber-500">{formatBDT(activeLoan.remainingPaisa)}</div>
                </div>
                <div>
                  <div className="text-xs font-sans text-slate-500">Next Due</div>
                  <div className="text-sm font-bold">
                    {nextInstallment ? `${formatBDT(nextInstallment.remainingPaisa)} · ${formatDateDDMMYYYY(nextInstallment.dueDate)}` : 'All Paid'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Submit bKash / Nagad / Rocket Payment */}
          {(defaultShowPayment || activeLoan.status === 'active') && (
            <form onSubmit={handlePaymentSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'বিকাশ / নগদ / রকেট পেমেন্ট জমা দিন' : 'Submit Manual MFS Payment (bKash / Nagad / Rocket)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'bn'
                    ? 'Transaction ID জমা দেওয়ার পর অনুমোদিত কর্মকর্তা যাচাই করলে কিস্তি আপডেট হবে।'
                    : 'Submitting a Transaction ID puts payment in Pending Verification until confirmed by authorized staff.'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 max-w-md">
                {(['bkash', 'nagad', 'rocket'] as const).map((p) => {
                  const enabled = config.paymentProviders[p].enabled;
                  return (
                    <button
                      key={p}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setProvider(p)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold uppercase transition-colors ${
                        provider === p
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070B14] p-4 text-xs space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {provider.toUpperCase()} ({providerCfg.accountType}): <span className="font-mono text-blue-500">{providerCfg.number}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? providerCfg.instructionsBn : providerCfg.instructionsEn}
                </div>
              </div>

              {payError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
                  {payError}
                </div>
              )}
              {paySuccess && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{paySuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Amount (৳) *</label>
                  <input
                    type="number"
                    min="1"
                    value={amountBDT}
                    onChange={(e) => setAmountBDT(e.target.value)}
                    placeholder={nextInstallment ? String(nextInstallment.remainingPaisa / 100) : '2000'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Transaction ID (TrxID) *</label>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="e.g. BK9X24M81Q"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono uppercase"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Payment Date *</label>
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Screenshot (Optional)</label>
                  <label className="flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Upload className="w-3.5 h-3.5" />
                    <span className="truncate">{screenshotFile ? screenshotFile.name : 'Upload Screenshot'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {busy ? 'Submitting...' : lang === 'bn' ? 'পেমেন্ট তথ্য জমা দিন' : 'Submit Payment for Verification'}
              </button>
            </form>
          )}

          {/* Installment Schedule */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'কিস্তির সময়সূচি' : 'Installment Schedule'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 pr-4">#</th>
                    <th className="py-2.5 pr-4">Due Date</th>
                    <th className="py-2.5 pr-4 text-right">Due</th>
                    <th className="py-2.5 pr-4 text-right">Paid</th>
                    <th className="py-2.5 pr-4 text-right">Remaining</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {loanInstallments.map((inst) => (
                    <tr key={inst.id}>
                      <td className="py-2.5 pr-4">{inst.installmentNumber}</td>
                      <td className="py-2.5 pr-4">{formatDateDDMMYYYY(inst.dueDate)}</td>
                      <td className="py-2.5 pr-4 text-right">{formatBDT(inst.duePaisa)}</td>
                      <td className="py-2.5 pr-4 text-right text-emerald-500">{formatBDT(inst.paidPaisa)}</td>
                      <td className="py-2.5 pr-4 text-right">{formatBDT(inst.remainingPaisa)}</td>
                      <td className="py-2.5 pr-4 font-sans uppercase">{inst.paymentMethod || '—'}</td>
                      <td className="py-2.5 font-sans">
                        <StatusText status={inst.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment History with Receipt Download */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'পেমেন্ট ইতিহাস ও রসিদ' : 'Payment History & Receipts'}
            </h3>
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">No payments submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 pr-4">Ref ID</th>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Provider</th>
                      <th className="py-2.5 pr-4">TrxID</th>
                      <th className="py-2.5 pr-4 text-right">Amount</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                    {payments.map((p) => (
                      <tr key={p.paymentRefId}>
                        <td className="py-2.5 pr-4">{p.paymentRefId}</td>
                        <td className="py-2.5 pr-4">{formatDateDDMMYYYY(p.paymentDate)}</td>
                        <td className="py-2.5 pr-4 uppercase">{p.provider}</td>
                        <td className="py-2.5 pr-4">{p.transactionId}</td>
                        <td className="py-2.5 pr-4 text-right font-semibold">{formatBDT(p.amountPaisa)}</td>
                        <td className="py-2.5 pr-4 font-sans"><StatusText status={p.status} /></td>
                        <td className="py-2.5 text-right font-sans">
                          {p.status === 'verified' && (
                            <button
                              type="button"
                              onClick={() => setReceiptState({ kind: 'payment_receipt', loan: activeLoan, payment: p })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-600/10 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-600/20"
                            >
                              <Printer className="w-3 h-3" />
                              Receipt
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {receiptState && (
        <ReceiptModal
          kind={receiptState.kind}
          config={config}
          loan={receiptState.loan}
          payment={receiptState.payment}
          customerCode={userAccount?.customerCode}
          onClose={() => setReceiptState(null)}
        />
      )}
    </div>
  );
};
