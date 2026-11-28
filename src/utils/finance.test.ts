import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPaisa,
  formatBDT,
  validateBDPhone,
  validateNID,
  calculateLoanSchedule,
  allocatePaymentAcrossInstallments,
} from './finance';

test('toPaisa converts string and numeric BDT to exact integer paisa', () => {
  assert.equal(toPaisa('10000'), 1000000);
  assert.equal(toPaisa('1250.75'), 125075);
  assert.equal(toPaisa('0.01'), 1);
  assert.equal(toPaisa(500.5), 50050);
  assert.equal(toPaisa('invalid'), 0);
});

test('formatBDT formats integer paisa accurately', () => {
  assert.equal(formatBDT(1000000), '৳ 10,000');
  assert.equal(formatBDT(125050), '৳ 1,250.50');
  assert.equal(formatBDT(-50000), '-৳ 500');
});

test('validateBDPhone validates and normalizes Bangladeshi mobile numbers', () => {
  assert.deepEqual(validateBDPhone('01712345678'), { valid: true, normalized: '01712345678' });
  assert.deepEqual(validateBDPhone('+8801812345678'), { valid: true, normalized: '01812345678' });
  assert.equal(validateBDPhone('01212345678').valid, false);
  assert.equal(validateBDPhone('0171234').valid, false);
});

test('validateNID accepts 10, 13, and 17 digit NID numbers', () => {
  assert.equal(validateNID('1234567890'), true);
  assert.equal(validateNID('1234567890123'), true);
  assert.equal(validateNID('19951234567890123'), true);
  assert.equal(validateNID('12345'), false);
});

test('Flat-rate loan calculation reconciles exact total repayment with zero rounding drift', () => {
  const result = calculateLoanSchedule({
    principalPaisa: toPaisa('10000'), // 10,000 BDT
    annualRateBps: 1200, // 12% p.a.
    method: 'flat',
    durationCount: 7, // odd number of months to force rounding remainder
    frequency: 'monthly',
    firstPaymentDateISO: '2026-12-01',
    serviceChargePaisa: toPaisa('100'),
  });

  // Interest = 10000 * 0.12 * (7/12) = 700 BDT = 70000 paisa
  assert.equal(result.interestPaisa, 70000);
  assert.equal(result.totalRepaymentPaisa, 1000000 + 70000 + 10000);

  const sumInstallments = result.schedule.reduce((acc, s) => acc + s.duePaisa, 0);
  const sumPrincipal = result.schedule.reduce((acc, s) => acc + s.principalPortionPaisa, 0);
  const sumInterest = result.schedule.reduce((acc, s) => acc + s.interestPortionPaisa, 0);
  const sumCharges = result.schedule.reduce((acc, s) => acc + s.chargePortionPaisa, 0);

  assert.equal(sumInstallments, result.totalRepaymentPaisa);
  assert.equal(sumPrincipal, result.principalPaisa);
  assert.equal(sumInterest, result.interestPaisa);
  assert.equal(sumCharges, result.serviceChargePaisa);
  assert.equal(result.schedule[result.schedule.length - 1].remainingPrincipalAfterPaisa, 0);
});

test('Reducing-balance calculation zeroes principal cleanly on final installment', () => {
  const result = calculateLoanSchedule({
    principalPaisa: toPaisa('24000'),
    annualRateBps: 1200,
    method: 'reducing',
    durationCount: 12,
    frequency: 'monthly',
    firstPaymentDateISO: '2026-12-01',
  });

  const sumPrincipal = result.schedule.reduce((acc, s) => acc + s.principalPortionPaisa, 0);
  const sumDue = result.schedule.reduce((acc, s) => acc + s.duePaisa, 0);

  assert.equal(sumPrincipal, 2400000);
  assert.equal(sumDue, result.totalRepaymentPaisa);
  assert.equal(result.schedule[11].remainingPrincipalAfterPaisa, 0);
  assert.ok(result.interestPaisa < 288000); // Reducing balance interest must be less than 12% flat (2,880 BDT)
});

test('allocatePaymentAcrossInstallments handles partial and multi-installment payments', () => {
  const installments = [
    {
      id: 'inst_1',
      duePaisa: 100000,
      paidPaisa: 0,
      remainingPaisa: 100000,
      principalPortionPaisa: 90000,
      interestPortionPaisa: 10000,
      status: 'due_today',
    },
    {
      id: 'inst_2',
      duePaisa: 100000,
      paidPaisa: 0,
      remainingPaisa: 100000,
      principalPortionPaisa: 90000,
      interestPortionPaisa: 10000,
      status: 'upcoming',
    },
  ];

  // Partial + full payment of 1500 BDT (150000 paisa)
  const allocation = allocatePaymentAcrossInstallments(150000, installments);
  assert.equal(allocation.allocations.length, 2);
  assert.equal(allocation.allocations[0].newStatus, 'paid');
  assert.equal(allocation.allocations[0].newRemainingPaisa, 0);
  assert.equal(allocation.allocations[1].newStatus, 'partially_paid');
  assert.equal(allocation.allocations[1].newRemainingPaisa, 50000);
  assert.equal(allocation.totalPrincipalAppliedPaisa + allocation.totalInterestAppliedPaisa, 150000);
});
