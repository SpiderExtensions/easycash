import type { Loan, PaymentRecord } from '../types/models';
import { formatBDT } from './finance';

export interface PaymentQrPayload {
  app: 'EasyCashWallet';
  org: string;
  ref: string;
  receiptNo: string | null;
  loanId: string;
  customer: string;
  provider: PaymentRecord['provider'];
  trxId: string;
  amountBDT: string;
  amountPaisa: number;
  date: string;
  status: PaymentRecord['status'];
  remainingBDT: string | null;
}

export function buildPaymentQrData(
  payment: PaymentRecord,
  loan?: Loan | null,
  orgName = 'Khudro Prerona'
): PaymentQrPayload {
  return {
    app: 'EasyCashWallet',
    org: orgName,
    ref: payment.paymentRefId,
    receiptNo: payment.receiptNumber || null,
    loanId: payment.loanId,
    customer: payment.customerName,
    provider: payment.provider,
    trxId: payment.transactionId,
    amountBDT: formatBDT(payment.amountPaisa),
    amountPaisa: payment.amountPaisa,
    date: payment.paymentDate,
    status: payment.status,
    remainingBDT: loan ? formatBDT(loan.remainingPaisa) : null,
  };
}

export function serializePaymentQrPayload(
  payment: PaymentRecord,
  loan?: Loan | null,
  orgName = 'Khudro Prerona'
): string {
  return JSON.stringify(buildPaymentQrData(payment, loan, orgName));
}

export function parsePaymentQrPayload(raw: string): Partial<PaymentQrPayload> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    if (typeof parsed.ref !== 'string' && typeof parsed.trxId !== 'string') return null;
    return {
      app: parsed.app === 'EasyCashWallet' ? 'EasyCashWallet' : undefined,
      org: typeof parsed.org === 'string' ? parsed.org : undefined,
      ref: typeof parsed.ref === 'string' ? parsed.ref : undefined,
      receiptNo: typeof parsed.receiptNo === 'string' ? parsed.receiptNo : null,
      loanId: typeof parsed.loanId === 'string' ? parsed.loanId : undefined,
      customer: typeof parsed.customer === 'string' ? parsed.customer : undefined,
      provider: typeof parsed.provider === 'string' ? (parsed.provider as PaymentRecord['provider']) : undefined,
      trxId: typeof parsed.trxId === 'string' ? parsed.trxId : undefined,
      amountPaisa: typeof parsed.amountPaisa === 'number' ? parsed.amountPaisa : undefined,
      amountBDT: typeof parsed.amountBDT === 'string' ? parsed.amountBDT : undefined,
      date: typeof parsed.date === 'string' ? parsed.date : undefined,
      status: typeof parsed.status === 'string' ? (parsed.status as PaymentRecord['status']) : undefined,
    };
  } catch {
    return null;
  }
}

export function matchPaymentByQrInput(
  rawInput: string,
  payments: PaymentRecord[]
): {
  matched: PaymentRecord | null;
  parsed: Partial<PaymentQrPayload> | null;
  integrityMatch: boolean;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { matched: null, parsed: null, integrityMatch: false };
  }

  const parsed = parsePaymentQrPayload(trimmed);
  if (parsed) {
    const found =
      payments.find(
        (p) =>
          (parsed.ref && p.paymentRefId === parsed.ref) ||
          (parsed.trxId &&
            p.transactionId.toLowerCase() === parsed.trxId.toLowerCase() &&
            (!parsed.provider || p.provider === parsed.provider))
      ) || null;

    const integrityMatch = Boolean(
      found &&
        (!parsed.ref || found.paymentRefId === parsed.ref) &&
        (!parsed.trxId || found.transactionId === parsed.trxId) &&
        (!parsed.loanId || found.loanId === parsed.loanId) &&
        (parsed.amountPaisa === undefined || found.amountPaisa === parsed.amountPaisa)
    );

    return { matched: found, parsed, integrityMatch };
  }

  // Fallback plain Ref / Receipt / TrxID lookup from handheld barcode scanner
  const q = trimmed.toLowerCase();
  const found =
    payments.find(
      (p) =>
        p.paymentRefId.toLowerCase() === q ||
        p.transactionId.toLowerCase() === q ||
        (p.receiptNumber || '').toLowerCase() === q
    ) || null;

  return { matched: found, parsed: null, integrityMatch: Boolean(found) };
}
