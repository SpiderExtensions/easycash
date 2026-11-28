import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, CheckCircle2, Copy, Download, Printer, QrCode, X } from 'lucide-react';
import type { Loan, PaymentRecord, PublicSystemConfig } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY } from '../../utils/finance';
import { buildPaymentQrData, serializePaymentQrPayload } from '../../utils/paymentQr';
import { StatusText } from '../common/StatusText';

export const PaymentQrModal: React.FC<{
  payment: PaymentRecord;
  loan?: Loan | null;
  config: PublicSystemConfig;
  busy?: boolean;
  onVerify?: () => void;
  onOpenReceipt?: () => void;
  onClose: () => void;
}> = ({ payment, loan, config, busy = false, onVerify, onOpenReceipt, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const qrPayload = useMemo(
    () => serializePaymentQrPayload(payment, loan, config.organizationNameEn),
    [payment, loan, config.organizationNameEn]
  );
  const summary = useMemo(
    () => buildPaymentQrData(payment, loan, config.organizationNameEn),
    [payment, loan, config.organizationNameEn]
  );

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 280,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked silently
    }
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `ECW-QR-${payment.paymentRefId}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-blue-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Payment Verification QR · {payment.paymentRefId}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* High-contrast QR container on clean white background for scanner reliability */}
          <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            {qrDataUrl ? (
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${payment.paymentRefId}`}
                  className="w-56 h-56 block"
                />
              </div>
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-xs text-slate-500">
                Generating QR...
              </div>
            )}
            <div className="text-[11px] text-slate-500 text-center">
              Scan with mobile camera or barcode scanner to inspect receipt integrity
            </div>
          </div>

          {/* Receipt & Payment Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <StatusText status={payment.status} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Customer</span>
              <span className="font-sans font-semibold text-slate-900 dark:text-white">{summary.customer}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Loan ID</span>
              <span>{summary.loanId}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Provider / TrxID</span>
              <span className="uppercase font-semibold">
                {summary.provider} · {summary.trxId}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Payment Date</span>
              <span>{formatDateDDMMYYYY(summary.date)}</span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-white">
              <span className="font-sans text-xs font-medium text-slate-500">Paid Amount</span>
              <span className="tabular-nums">{formatBDT(payment.amountPaisa)}</span>
            </div>
            {summary.receiptNo && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Receipt No</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{summary.receiptNo}</span>
              </div>
            )}
            {summary.remainingBDT && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Loan Balance</span>
                <span>{summary.remainingBDT}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!qrDataUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Payload'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              {onVerify && (payment.status === 'pending_verification' || payment.status === 'correction_requested') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onVerify}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verify & Credit
                </button>
              )}
              {onOpenReceipt && payment.status === 'verified' && (
                <button
                  type="button"
                  onClick={onOpenReceipt}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Receipt
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
