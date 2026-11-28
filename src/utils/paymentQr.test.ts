import test from 'node:test';
import assert from 'node:assert/strict';
import type { Loan, PaymentRecord } from '../types/models';
import {
  buildPaymentQrData,
  matchPaymentByQrInput,
  parsePaymentQrPayload,
  serializePaymentQrPayload,
} from './paymentQr';

const SAMPLE_PAYMENT: PaymentRecord = {
  paymentRefId: 'ECW-PAY-2026-100234',
  loanId: 'ECW-LN-2026-500100',
  customerUid: 'cust-1',
  customerName: 'Rahim Uddin',
  provider: 'bkash',
  amountPaisa: 235000,
  transactionId: 'BKA9X7821K',
  paymentDate: '2026-11-28',
  status: 'pending_verification',
};

const SAMPLE_LOAN: Loan = {
  loanId: 'ECW-LN-2026-500100',
  applicationId: 'ECW-LOAN-2026-11',
  customerUid: 'cust-1',
  customerName: 'Rahim Uddin',
  category: 'business',
  principalPaisa: 2500000,
  interestPaisa: 300000,
  serviceChargePaisa: 15000,
  totalRepaymentPaisa: 2815000,
  paidPrincipalPaisa: 0,
  paidInterestPaisa: 0,
  paidTotalPaisa: 0,
  remainingPaisa: 2815000,
  installmentCount: 12,
  completedInstallments: 0,
  frequency: 'monthly',
  annualRateBps: 1200,
  calculationMethod: 'flat',
  disbursementMethod: 'cash',
  disbursedByUid: 'admin-1',
  status: 'active',
};

test('serializePaymentQrPayload and parsePaymentQrPayload round-trip receipt metadata accurately', () => {
  const payloadStr = serializePaymentQrPayload(SAMPLE_PAYMENT, SAMPLE_LOAN, 'Khudro Prerona');
  const parsed = parsePaymentQrPayload(payloadStr);

  assert.ok(parsed);
  assert.equal(parsed.app, 'EasyCashWallet');
  assert.equal(parsed.ref, 'ECW-PAY-2026-100234');
  assert.equal(parsed.trxId, 'BKA9X7821K');
  assert.equal(parsed.amountPaisa, 235000);
  assert.equal(parsed.amountBDT, '৳ 2,350');
  assert.equal(buildPaymentQrData(SAMPLE_PAYMENT, SAMPLE_LOAN).remainingBDT, '৳ 28,150');
});

test('matchPaymentByQrInput validates exact match and detects tampered amount payloads', () => {
  const validQr = serializePaymentQrPayload(SAMPLE_PAYMENT, SAMPLE_LOAN);
  const resValid = matchPaymentByQrInput(validQr, [SAMPLE_PAYMENT]);
  assert.equal(resValid.matched?.paymentRefId, SAMPLE_PAYMENT.paymentRefId);
  assert.equal(resValid.integrityMatch, true);

  const tamperedQr = validQr.replace('235000', '999900');
  const resTampered = matchPaymentByQrInput(tamperedQr, [SAMPLE_PAYMENT]);
  assert.equal(resTampered.matched?.paymentRefId, SAMPLE_PAYMENT.paymentRefId);
  assert.equal(resTampered.integrityMatch, false);

  const plainRef = matchPaymentByQrInput('BKA9X7821K', [SAMPLE_PAYMENT]);
  assert.equal(plainRef.matched?.paymentRefId, SAMPLE_PAYMENT.paymentRefId);
  assert.equal(plainRef.integrityMatch, true);
});
