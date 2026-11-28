import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Printer, QrCode, RotateCcw, ScanLine, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { verifyPaymentAtomic } from '../../services/firestoreService';
import type { Loan, PaymentRecord, PaymentVerificationStatus, PublicSystemConfig } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY } from '../../utils/finance';
import { matchPaymentByQrInput, serializePaymentQrPayload } from '../../utils/paymentQr';
import { ReceiptModal } from '../common/ReceiptModal';
import { StatusText } from '../common/StatusText';
import { PaymentQrModal } from './PaymentQrModal';

const PaymentQrThumbnail: React.FC<{
  payment: PaymentRecord;
  loan?: Loan | null;
  orgName: string;
  onClick: () => void;
}> = ({ payment, loan, orgName, onClick }) => {
  const [src, setSrc] = useState<string>('');
  const payload = useMemo(
    () => serializePaymentQrPayload(payment, loan, orgName),
    [payment, loan, orgName]
  );

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'L',
      margin: 1,
      width: 112,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (mounted) setSrc(url);
      })
      .catch(() => {
        if (mounted) setSrc('');
      });
    return () => {
      mounted = false;
    };
  }, [payload]);

  return (
    <button
      type="button"
      onClick={onClick}
      title="Open scannable payment QR code"
      aria-label={`View QR code for ${payment.paymentRefId}`}
      className="shrink-0 group relative rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1.5 hover:border-blue-500 transition-colors"
    >
      {src ? (
        <img src={src} alt={`QR ${payment.paymentRefId}`} className="w-14 h-14 block rounded-md" />
      ) : (
        <div className="w-14 h-14 flex items-center justify-center text-slate-400">
          <QrCode className="w-6 h-6" />
        </div>
      )}
    </button>
  );
};

export const PaymentVerificationView: React.FC<{
  payments: PaymentRecord[];
  loans: Loan[];
  config: PublicSystemConfig;
}> = ({ payments, loans, config }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const [filter, setFilter] = useState<'all' | PaymentVerificationStatus>('pending_verification');
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [receiptPair, setReceiptPair] = useState<{ loan: Loan; payment: PaymentRecord } | null>(null);
  const [qrPayment, setQrPayment] = useState<PaymentRecord | null>(null);

  // Quick QR / Receipt Scanner Verifier
  const [showScanner, setShowScanner] = useState(false);
  const [scanInput, setScanInput] = useState('');

  const loanMap = useMemo(() => {
    const m = new Map<string, Loan>();
    for (const l of loans) m.set(l.loanId, l);
    return m;
  }, [loans]);

  const filtered = useMemo(() => {
    if (filter === 'all') return payments;
    return payments.filter((p) => p.status === filter);
  }, [payments, filter]);

  const scanResult = useMemo(() => {
    if (!scanInput.trim()) return null;
    return matchPaymentByQrInput(scanInput, payments);
  }, [scanInput, payments]);

  const handleDecision = async (
    payment: PaymentRecord,
    decision: 'verified' | 'rejected' | 'correction_requested'
  ) => {
    if (!userAccount) return;
    const reason = (reasonMap[payment.paymentRefId] || '').trim();
    if (decision !== 'verified' && !reason) {
      setFeedback('Enter a rejection or correction reason before declining.');
      return;
    }
    setBusyId(payment.paymentRefId);
    setFeedback(null);
    try {
      await verifyPaymentAtomic({
        paymentRefId: payment.paymentRefId,
        decision,
        rejectionReason: reason,
        actorUid: userAccount.uid,
        actorRole: userAccount.role,
      });
      setFeedback(`Payment ${payment.paymentRefId} marked as ${decision}.`);
      setQrPayment(null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'পেমেন্ট যাচাইকরণ কিউ' : 'Manual Payment Verification Queue'}
          </h2>
          <p className="text-xs text-slate-500">
            Verify bKash, Nagad & Rocket TrxIDs atomically and inspect scannable receipt QR codes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowScanner((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
              showScanner
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'QR যাচাই স্ক্যানার' : 'Verify QR Payload'}</span>
          </button>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | PaymentVerificationStatus)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            <option value="pending_verification">Pending Verification</option>
            <option value="verified">Verified</option>
            <option value="correction_requested">Correction Requested</option>
            <option value="rejected">Rejected</option>
            <option value="all">All ({payments.length})</option>
          </select>
        </div>
      </div>

      {/* Scanner / Paste Verifier Panel */}
      {showScanner && (
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <ScanLine className="w-4 h-4 text-blue-500" />
              <span>
                {lang === 'bn'
                  ? 'স্ক্যান করা QR কোড বা রেফারেন্স / TrxID লিখুন'
                  : 'Scan or paste QR payload, Payment Ref, Receipt No, or TrxID'}
              </span>
            </div>
            {scanInput && (
              <button
                type="button"
                onClick={() => setScanInput('')}
                className="text-[11px] text-slate-500 hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <input
            type="text"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            placeholder='{"app":"EasyCashWallet","ref":"ECW-PAY-..."} or ECW-PAY-... or TrxID'
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
          />

          {scanResult && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              {scanResult.matched ? (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          scanResult.integrityMatch
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {scanResult.integrityMatch
                          ? 'Authentic Match Verified Against Ledger'
                          : 'Warning: QR Payload Field Mismatch'}
                      </span>
                      <StatusText status={scanResult.matched.status} />
                    </div>
                    <div className="font-mono text-slate-500">
                      {scanResult.matched.paymentRefId} · {scanResult.matched.customerName} ·{' '}
                      {formatBDT(scanResult.matched.amountPaisa)} · TrxID: {scanResult.matched.transactionId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrPayment(scanResult.matched)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Inspect Payment QR
                  </button>
                </>
              ) : (
                <div className="text-red-600 dark:text-red-400 font-medium">
                  No matching payment record found for the scanned QR code or reference.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-10 text-center text-xs text-slate-500">
            No payments in this filter queue
          </div>
        ) : (
          filtered.map((p) => {
            const loan = loanMap.get(p.loanId);
            return (
              <div
                key={p.paymentRefId}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <PaymentQrThumbnail
                    payment={p}
                    loan={loan}
                    orgName={config.organizationNameEn}
                    onClick={() => setQrPayment(p)}
                  />
                  <div className="space-y-1.5 text-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">{p.paymentRefId}</span>
                      <span className="uppercase font-mono font-semibold text-blue-600 dark:text-blue-400">
                        {p.provider}
                      </span>
                      <StatusText status={p.status} />
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {p.customerName} · <span className="font-mono">{formatBDT(p.amountPaisa)}</span>
                    </div>
                    <div className="font-mono text-slate-500">
                      Loan: {p.loanId} · TrxID:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{p.transactionId}</strong> · Date:{' '}
                      {formatDateDDMMYYYY(p.paymentDate)}
                    </div>
                    {p.screenshotUrl && (
                      <a
                        href={p.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-blue-500 hover:underline mt-1"
                      >
                        View Submitted Payment Screenshot
                      </a>
                    )}
                  </div>
                </div>

                {p.status === 'pending_verification' || p.status === 'correction_requested' ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrPayment(p)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5 text-blue-500" />
                      QR Code
                    </button>
                    <input
                      type="text"
                      value={reasonMap[p.paymentRefId] || ''}
                      onChange={(e) =>
                        setReasonMap((prev) => ({ ...prev, [p.paymentRefId]: e.target.value }))
                      }
                      placeholder="Reason (if rejecting)..."
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === p.paymentRefId}
                      onClick={() => handleDecision(p, 'verified')}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verify & Credit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.paymentRefId}
                      onClick={() => handleDecision(p, 'correction_requested')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Correction
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.paymentRefId}
                      onClick={() => handleDecision(p, 'rejected')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 whitespace-nowrap disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQrPayment(p)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <QrCode className="w-3.5 h-3.5 text-blue-500" />
                      QR Code
                    </button>
                    {p.status === 'verified' && loan && (
                      <button
                        type="button"
                        onClick={() => setReceiptPair({ loan, payment: p })}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print Receipt
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {qrPayment && (
        <PaymentQrModal
          payment={qrPayment}
          loan={loanMap.get(qrPayment.loanId)}
          config={config}
          busy={busyId === qrPayment.paymentRefId}
          onVerify={
            qrPayment.status === 'pending_verification' || qrPayment.status === 'correction_requested'
              ? () => handleDecision(qrPayment, 'verified')
              : undefined
          }
          onOpenReceipt={
            qrPayment.status === 'verified' && loanMap.get(qrPayment.loanId)
              ? () => {
                  const loan = loanMap.get(qrPayment.loanId)!;
                  const pay = qrPayment;
                  setQrPayment(null);
                  setReceiptPair({ loan, payment: pay });
                }
              : undefined
          }
          onClose={() => setQrPayment(null)}
        />
      )}

      {receiptPair && (
        <ReceiptModal
          kind="payment_receipt"
          config={config}
          loan={receiptPair.loan}
          payment={receiptPair.payment}
          onClose={() => setReceiptPair(null)}
        />
      )}
    </div>
  );
};
