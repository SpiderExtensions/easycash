import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { formatBDT, formatDateDDMMYYYY } from '../../utils/finance';
import type { Loan, PaymentRecord, PublicSystemConfig } from '../../types/models';
import { BrandMark } from './BrandMark';

export type ReceiptDocumentKind = 'payment_receipt' | 'disbursement_receipt' | 'loan_agreement' | 'no_dues';

export interface ReceiptModalProps {
  kind: ReceiptDocumentKind;
  config: PublicSystemConfig;
  loan: Loan;
  payment?: PaymentRecord;
  customerCode?: string;
  collectedByName?: string;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  kind,
  config,
  loan,
  payment,
  customerCode,
  collectedByName,
  onClose,
}) => {
  const [printMode, setPrintMode] = useState<'a4' | 'thermal'>('a4');

  const handlePrint = (mode: 'a4' | 'thermal') => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const titleMap: Record<ReceiptDocumentKind, string> = {
    payment_receipt: 'Installment Payment Receipt / কিস্তি পরিশোধ রসিদ',
    disbursement_receipt: 'Loan Disbursement Receipt / ঋণ বিতরণ রসিদ',
    loan_agreement: 'Microfinance Loan Agreement / ঋণ চুক্তিপত্র',
    no_dues: 'No Dues Certificate / ঋণ পরিশোধ সনদপত্র',
  };

  const receiptNo = payment?.receiptNumber || payment?.paymentRefId || loan.loanId;
  const amountPaisa = payment ? payment.amountPaisa : loan.principalPaisa;
  const prevBalancePaisa = payment ? loan.remainingPaisa + payment.amountPaisa : loan.totalRepaymentPaisa;
  const remBalancePaisa = payment ? loan.remainingPaisa : loan.remainingPaisa;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden shadow-2xl">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{titleMap[kind]}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePrint('a4')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4 / PDF
            </button>
            <button
              type="button"
              onClick={() => handlePrint('thermal')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              80mm Thermal
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto bg-slate-100 dark:bg-slate-950/60 flex justify-center">
          <div
            id="ecw-print-root"
            className={`bg-white text-slate-900 border border-slate-200 p-6 space-y-5 ${
              printMode === 'thermal' ? 'thermal-80mm w-[302px] text-xs' : 'w-full max-w-[680px] text-sm rounded-xl'
            }`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <BrandMark size={printMode === 'thermal' ? 28 : 40} />
                <div>
                  <div className="font-bold text-base leading-tight">Easy Cash Wallet</div>
                  <div className="font-semibold text-slate-700">{config.organizationNameBn} ({config.organizationNameEn})</div>
                  <div className="text-xs text-slate-500 mt-0.5">{config.officeAddress}</div>
                  <div className="text-xs text-slate-500">Contact: {config.contactPhone}</div>
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="text-slate-500">Receipt / Ref</div>
                <div className="font-bold text-slate-900">{receiptNo}</div>
                <div className="text-slate-500 mt-1">
                  {formatDateDDMMYYYY(payment?.paymentDate || new Date())}
                </div>
              </div>
            </div>

            <div className="text-center font-bold uppercase tracking-wide text-slate-800 border-b border-dashed border-slate-300 pb-2">
              {titleMap[kind]}
            </div>

            {kind === 'loan_agreement' ? (
              <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                <p>
                  This microfinance loan agreement is executed between <strong>{config.organizationNameBn} (Easy Cash Wallet)</strong> and
                  Borrower <strong>{loan.customerName}</strong> (Customer ID: <span className="font-mono">{customerCode || loan.customerUid.slice(0, 10)}</span>).
                </p>
                <div className="grid grid-cols-2 gap-2 border border-slate-200 rounded-lg p-3 bg-slate-50 font-mono">
                  <div>Loan ID: <strong>{loan.loanId}</strong></div>
                  <div>Principal: <strong>{formatBDT(loan.principalPaisa)}</strong></div>
                  <div>Service/Interest: <strong>{formatBDT(loan.interestPaisa)}</strong></div>
                  <div>Total Repayment: <strong>{formatBDT(loan.totalRepaymentPaisa)}</strong></div>
                  <div>Installments: <strong>{loan.installmentCount} ({loan.frequency})</strong></div>
                  <div>Method: <strong>{loan.calculationMethod} ({loan.annualRateBps / 100}% p.a.)</strong></div>
                </div>
                <p>
                  The borrower agrees to repay installments punctually according to the generated repayment schedule via approved MFS channels (bKash/Nagad/Rocket) or authorized cash collection officers.
                </p>
              </div>
            ) : kind === 'no_dues' ? (
              <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                <p>
                  This is to certify that <strong>{loan.customerName}</strong> (Loan ID: <span className="font-mono font-bold">{loan.loanId}</span>) has{' '}
                  {loan.remainingPaisa === 0 ? (
                    <strong className="text-emerald-700">fully repaid</strong>
                  ) : (
                    <span>currently repaid {formatBDT(loan.paidTotalPaisa)} out of {formatBDT(loan.totalRepaymentPaisa)}</span>
                  )}{' '}
                  under Easy Cash Wallet ({config.organizationNameBn}).
                </p>
                <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 font-mono space-y-1">
                  <div>Principal Disbursed: {formatBDT(loan.principalPaisa)}</div>
                  <div>Total Paid: {formatBDT(loan.paidTotalPaisa)}</div>
                  <div>Remaining Balance: {formatBDT(loan.remainingPaisa)}</div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 font-mono text-xs">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Customer Name</span>
                  <span className="font-semibold text-slate-900">{loan.customerName}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Customer ID</span>
                  <span>{customerCode || loan.customerUid.slice(0, 12)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Loan ID</span>
                  <span className="font-semibold">{loan.loanId}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="uppercase">{payment?.provider || loan.disbursementMethod}</span>
                </div>
                {payment?.transactionId && (
                  <div className="flex justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-500">Transaction ID</span>
                    <span>{payment.transactionId}</span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-500">Previous Balance</span>
                  <span>{formatBDT(prevBalancePaisa)}</span>
                </div>
                <div className="flex justify-between py-2 border-y border-slate-300 text-sm font-bold text-slate-900">
                  <span>{kind === 'disbursement_receipt' ? 'Disbursed Amount' : 'Paid Amount'}</span>
                  <span>{formatBDT(amountPaisa)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Remaining Balance</span>
                  <span className="font-bold">{formatBDT(remBalancePaisa)}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Processed / Collected By</span>
                  <span>{collectedByName || payment?.collectedByUid || loan.disbursedByUid.slice(0, 10)}</span>
                </div>
              </div>
            )}

            {/* Signature Area */}
            <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-slate-600">
              <div className="border-t border-slate-400 pt-1.5 text-center">Customer Signature</div>
              <div className="border-t border-slate-400 pt-1.5 text-center">Authorized Officer ({config.organizationNameBn})</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
