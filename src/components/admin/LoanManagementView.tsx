import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, FileText, Printer, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { disburseLoanAtomic, reviewLoanApplication } from '../../services/firestoreService';
import type {
  CalculationMethod,
  Loan,
  LoanApplication,
  PublicSystemConfig,
  UserAccount,
} from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, toPaisa } from '../../utils/finance';
import { ReceiptModal, type ReceiptDocumentKind } from '../common/ReceiptModal';
import { StatusText } from '../common/StatusText';

export const LoanManagementView: React.FC<{
  mode: 'applications' | 'active_loans' | 'disbursement';
  applications: LoanApplication[];
  loans: Loan[];
  users: UserAccount[];
  config: PublicSystemConfig;
}> = ({ mode, applications, loans, users, config }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();

  const [selectedAppId, setSelectedAppId] = useState<string>(applications[0]?.applicationId || '');
  const [approvedAmountBDT, setApprovedAmountBDT] = useState('');
  const [annualRatePct, setAnnualRatePct] = useState('12');
  const [calcMethod, setCalcMethod] = useState<CalculationMethod>('flat');
  const [adminNotes, setAdminNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  // Disbursement controls
  const [disbMethod, setDisbMethod] = useState<'cash' | 'bank_transfer' | 'mobile_wallet'>('cash');
  const [sourceAccount, setSourceAccount] = useState<'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket'>('cash');
  const [assignedOfficerUid, setAssignedOfficerUid] = useState('');
  const [serviceChargeBDT, setServiceChargeBDT] = useState('0');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loanFilter, setLoanFilter] = useState<'all' | 'active' | 'completed' | 'defaulted'>('all');
  const [receiptState, setReceiptState] = useState<{ kind: ReceiptDocumentKind; loan: Loan } | null>(null);

  const officers = useMemo(
    () => users.filter((u) => u.role === 'collection_officer' || u.role === 'employee' || u.role === 'admin'),
    [users]
  );

  const visibleApps = useMemo(() => {
    if (mode === 'disbursement') {
      return applications.filter((a) => a.status === 'approved' || a.status === 'disbursement_pending');
    }
    return applications;
  }, [applications, mode]);

  const activeApp = useMemo(
    () => visibleApps.find((a) => a.applicationId === selectedAppId) || visibleApps[0] || null,
    [visibleApps, selectedAppId]
  );

  const filteredLoans = useMemo(() => {
    if (loanFilter === 'all') return loans;
    return loans.filter((l) => l.status === loanFilter);
  }, [loans, loanFilter]);

  const selectApp = (app: LoanApplication) => {
    setSelectedAppId(app.applicationId);
    setApprovedAmountBDT(String((app.approvedAmountPaisa || app.requestedAmountPaisa) / 100));
    setAnnualRatePct(String((app.annualRateBps || 1200) / 100));
    setCalcMethod(app.calculationMethod || 'flat');
    setAdminNotes(app.adminNotes || '');
    setFeedback(null);
  };

  const handleReview = async (decision: 'under_review' | 'documents_required' | 'approved' | 'rejected') => {
    if (!activeApp || !userAccount) return;
    if ((decision === 'rejected' || decision === 'documents_required') && !rejectionReason.trim()) {
      setFeedback('Enter rejection or document request reason.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const appAmtPaisa = approvedAmountBDT ? toPaisa(approvedAmountBDT) : activeApp.requestedAmountPaisa;
      await reviewLoanApplication({
        applicationId: activeApp.applicationId,
        customerUid: activeApp.customerUid,
        decision,
        approvedAmountPaisa: decision === 'approved' ? appAmtPaisa : undefined,
        annualRateBps: Math.round(Number(annualRatePct || 12) * 100),
        calculationMethod: calcMethod,
        adminNotes: adminNotes.trim(),
        rejectionReason: rejectionReason.trim(),
        reviewerUid: userAccount.uid,
        reviewerRole: userAccount.role,
      });
      setFeedback(`Application ${activeApp.applicationId} updated to ${decision}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDisburse = async () => {
    if (!activeApp || !userAccount) return;
    setBusy(true);
    setFeedback(null);
    try {
      const loanId = await disburseLoanAtomic({
        applicationId: activeApp.applicationId,
        disbursementMethod: disbMethod,
        sourceAccountId: sourceAccount,
        assignedOfficerUid: assignedOfficerUid || undefined,
        serviceChargePaisa: toPaisa(serviceChargeBDT || '0'),
        actorUid: userAccount.uid,
        actorRole: userAccount.role,
      });
      setFeedback(`Loan ${loanId} disbursed & installment schedule activated.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Disbursement failed');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'active_loans') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'সক্রিয় ও সমাপ্ত ঋণ পোর্টফোলিও' : 'Loan Portfolio Registry'}
            </h2>
            <p className="text-xs text-slate-500">
              {loans.length} total loans · Print Loan Agreements, Disbursement Receipts & No Dues Certificates
            </p>
          </div>
          <select
            value={loanFilter}
            onChange={(e) => setLoanFilter(e.target.value as 'all' | 'active' | 'completed' | 'defaulted')}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="all">All ({loans.length})</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="defaulted">Defaulted</option>
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Loan ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Principal</th>
                <th className="py-3 px-4 text-right">Total Repayable</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Remaining</th>
                <th className="py-3 px-4">Progress</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Documents</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredLoans.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">No loans match the filter</td>
                </tr>
              ) : (
                filteredLoans.map((l) => (
                  <tr key={l.loanId} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900 dark:text-white">{l.loanId}</td>
                    <td className="py-3 px-4">{l.customerName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(l.principalPaisa)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatBDT(l.totalRepaymentPaisa)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatBDT(l.paidTotalPaisa)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatBDT(l.remainingPaisa)}
                    </td>
                    <td className="py-3 px-4 font-mono">
                      {l.completedInstallments}/{l.installmentCount} ({l.frequency})
                    </td>
                    <td className="py-3 px-4"><StatusText status={l.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReceiptState({ kind: 'disbursement_receipt', loan: l })}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Printer className="w-3 h-3 inline mr-1" />
                          Receipt
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptState({ kind: 'loan_agreement', loan: l })}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <FileText className="w-3 h-3 inline mr-1" />
                          Agreement
                        </button>
                        {l.remainingPaisa === 0 && (
                          <button
                            type="button"
                            onClick={() => setReceiptState({ kind: 'no_dues', loan: l })}
                            className="px-2 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            No Dues
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {receiptState && (
          <ReceiptModal
            kind={receiptState.kind}
            config={config}
            loan={receiptState.loan}
            onClose={() => setReceiptState(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {mode === 'disbursement'
            ? lang === 'bn' ? 'অনুমোদিত ঋণ বিতরণ (Disbursement)' : 'Approved Loan Disbursement'
            : lang === 'bn' ? 'ঋণের আবেদন পর্যালোচনা' : 'Loan Applications Review'}
        </h2>
        <p className="text-xs text-slate-500">
          {mode === 'disbursement'
            ? 'Activate installment schedules and debit cash/bank/MFS accounts atomically'
            : 'Inspect financial capability, guarantor information, and approve or reject applications'}
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[620px] overflow-y-auto">
            {visibleApps.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No applications in this queue</div>
            ) : (
              visibleApps.map((app) => (
                <button
                  key={app.applicationId}
                  type="button"
                  onClick={() => selectApp(app)}
                  className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors ${
                    activeApp?.applicationId === app.applicationId ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      {app.applicationId}
                    </span>
                    <StatusText status={app.status} />
                  </div>
                  <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1">
                    {app.customerName}
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mt-1">
                    <span>{formatBDT(app.requestedAmountPaisa)}</span>
                    <span>{app.durationCount} ({app.frequency})</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          {activeApp ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-xs text-slate-500">{activeApp.applicationId} · {activeApp.category}</div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{activeApp.customerName}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Purpose: {activeApp.purpose}</p>
                </div>
                <StatusText status={activeApp.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-500">Requested</span>
                  <div className="font-mono font-bold text-sm mt-0.5">{formatBDT(activeApp.requestedAmountPaisa)}</div>
                </div>
                <div>
                  <span className="text-slate-500">Monthly Income</span>
                  <div className="font-mono font-semibold mt-0.5">{formatBDT(activeApp.monthlyIncomePaisa)}</div>
                </div>
                <div>
                  <span className="text-slate-500">Monthly Expenses</span>
                  <div className="font-mono font-semibold mt-0.5">{formatBDT(activeApp.monthlyExpensesPaisa)}</div>
                </div>
                <div>
                  <span className="text-slate-500">First Due Date</span>
                  <div className="font-mono font-semibold mt-0.5">{formatDateDDMMYYYY(activeApp.preferredFirstDate)}</div>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Guarantor</span>
                  <div className="font-medium mt-0.5">
                    {activeApp.guarantorName} ({activeApp.guarantorRelationship}) · {activeApp.guarantorMobile}
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500">Guarantor NID / Address</span>
                  <div className="font-mono mt-0.5">{activeApp.guarantorNid} · {activeApp.guarantorAddress}</div>
                </div>
              </div>

              {activeApp.documentUrls && Object.keys(activeApp.documentUrls).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Uploaded Documents</div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(activeApp.documentUrls).map(([key, url]) => (
                      <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-900"
                      >
                        {key.replace(/_/g, ' ')}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval Controls */}
              {activeApp.status !== 'disbursed' && (
                <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-500 mb-1">Approved Principal (BDT)</label>
                      <input
                        type="number"
                        value={approvedAmountBDT}
                        onChange={(e) => setApprovedAmountBDT(e.target.value)}
                        placeholder={String(activeApp.requestedAmountPaisa / 100)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Annual Rate (%)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={annualRatePct}
                        onChange={(e) => setAnnualRatePct(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Method</label>
                      <select
                        value={calcMethod}
                        onChange={(e) => setCalcMethod(e.target.value as CalculationMethod)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      >
                        <option value="flat">Flat Rate</option>
                        <option value="reducing">Reducing Balance</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Internal approval notes..."
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Rejection / Document request reason..."
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve Application
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('under_review')}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Mark Under Review
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('documents_required')}
                      className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap"
                    >
                      Request Docs
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleReview('rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Disbursement Block */}
              {(activeApp.status === 'approved' || activeApp.status === 'disbursement_pending') && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    <Banknote className="w-4 h-4" />
                    <span>Disburse Loan & Activate Repayment Schedule</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-500 mb-1">Disbursement Mode</label>
                      <select
                        value={disbMethod}
                        onChange={(e) => setDisbMethod(e.target.value as 'cash' | 'bank_transfer' | 'mobile_wallet')}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="cash">Cash</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="mobile_wallet">Mobile Wallet (MFS)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Debit Source Account</label>
                      <select
                        value={sourceAccount}
                        onChange={(e) => setSourceAccount(e.target.value as 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket')}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="cash">Cash in Hand</option>
                        <option value="bank">Bank Account</option>
                        <option value="bkash">bKash Wallet</option>
                        <option value="nagad">Nagad Wallet</option>
                        <option value="rocket">Rocket Wallet</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Service Charge (BDT)</label>
                      <input
                        type="number"
                        value={serviceChargeBDT}
                        onChange={(e) => setServiceChargeBDT(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-500 mb-1">Assign Officer</label>
                      <select
                        value={assignedOfficerUid}
                        onChange={(e) => setAssignedOfficerUid(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="">Unassigned</option>
                        {officers.map((o) => (
                          <option key={o.uid} value={o.uid}>
                            {o.fullName} ({o.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDisburse}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Banknote className="w-4 h-4" />
                    <span>{busy ? 'Disbursing...' : 'Disburse Now & Generate Schedule'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-12 text-center text-xs text-slate-500">
              Select a loan application to review or disburse
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
