import type { CalculationMethod, RepaymentFrequency } from '../types/models';

/**
 * Parses a decimal BDT input string or integer into exact integer paisa (1 BDT = 100 paisa).
 * Never uses cumulative floating-point money arithmetic.
 */
export function toPaisa(input: string | number): number {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return 0;
    return toPaisa(input.toFixed(2));
  }
  const cleaned = input.replace(/,/g, '').trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return 0;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const paisa = Number(wholePart) * 100 + Number(paddedFrac);
  return negative ? -paisa : paisa;
}

/**
 * Formats integer paisa into Bangladeshi Taka string (৳ 12,500 or ৳ 12,500.50).
 */
export function formatBDT(paisa: number, showDecimals = false): string {
  const safePaisa = Math.round(Number.isFinite(paisa) ? paisa : 0);
  const negative = safePaisa < 0;
  const absPaisa = Math.abs(safePaisa);
  const whole = Math.floor(absPaisa / 100);
  const frac = absPaisa % 100;

  // Bangladeshi / South Asian grouping: 1,00,000 style or standard international
  const formattedWhole = whole.toLocaleString('en-IN');
  const sign = negative ? '-' : '';
  if (showDecimals || frac !== 0) {
    return `${sign}৳ ${formattedWhole}.${String(frac).padStart(2, '0')}`;
  }
  return `${sign}৳ ${formattedWhole}`;
}

/**
 * Formats YYYY-MM-DD or timestamp into DD/MM/YYYY (Asia/Dhaka).
 */
export function formatDateDDMMYYYY(value: string | Date | { toDate?: () => Date } | null | undefined): string {
  if (!value) return '—';
  let date: Date;
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split('-');
      return `${d}/${m}/${y}`;
    }
    date = new Date(value);
  } else if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && typeof value.toDate === 'function') {
    date = value.toDate();
  } else {
    return '—';
  }
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${d}/${m}/${y}`;
}

export function getTodayDhakaISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/**
 * Validates Bangladeshi mobile numbers (013..019, 11 digits).
 */
export function validateBDPhone(phone: string): { valid: boolean; normalized: string } {
  const stripped = phone.replace(/[\s\-()]/g, '');
  let normalized = stripped;
  if (stripped.startsWith('+880')) {
    normalized = '0' + stripped.slice(4);
  } else if (stripped.startsWith('880')) {
    normalized = '0' + stripped.slice(3);
  }
  const valid = /^01[3-9]\d{8}$/.test(normalized);
  return { valid, normalized };
}

export function validateNID(nid: string): boolean {
  const cleaned = nid.replace(/\s+/g, '');
  return /^(\d{10}|\d{13}|\d{17})$/.test(cleaned);
}

export interface ScheduleItem {
  installmentNumber: number;
  dueDate: string; // YYYY-MM-DD
  duePaisa: number;
  principalPortionPaisa: number;
  interestPortionPaisa: number;
  chargePortionPaisa: number;
  remainingPrincipalAfterPaisa: number;
}

export interface LoanCalculationResult {
  principalPaisa: number;
  interestPaisa: number;
  serviceChargePaisa: number;
  totalRepaymentPaisa: number;
  installmentCount: number;
  baseInstallmentPaisa: number;
  finalInstallmentPaisa: number;
  firstDueDate: string;
  finalDueDate: string;
  schedule: ScheduleItem[];
}

export function addPeriodToISO(startISO: string, frequency: RepaymentFrequency, stepIndex: number): string {
  const [y, m, d] = startISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  if (frequency === 'daily') {
    dt.setUTCDate(dt.getUTCDate() + stepIndex);
  } else if (frequency === 'weekly') {
    dt.setUTCDate(dt.getUTCDate() + stepIndex * 7);
  } else if (frequency === 'biweekly') {
    dt.setUTCDate(dt.getUTCDate() + stepIndex * 14);
  } else {
    // monthly: preserve day of month or clamp to month end
    const targetMonth = dt.getUTCMonth() + stepIndex;
    const targetYear = dt.getUTCFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const maxDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    dt.setUTCFullYear(targetYear, normalizedMonth, Math.min(d || 1, maxDay));
  }
  return dt.toISOString().slice(0, 10);
}

/**
 * Pure integer-paisa loan & installment schedule calculator.
 * Supports both Flat Rate and Reducing Balance methods with exact final-installment rounding reconciliation.
 */
export function calculateLoanSchedule(params: {
  principalPaisa: number;
  annualRateBps: number; // e.g., 1200 = 12.00% p.a.
  method: CalculationMethod;
  durationCount: number;
  frequency: RepaymentFrequency;
  firstPaymentDateISO: string;
  serviceChargePaisa?: number;
}): LoanCalculationResult {
  const principalPaisa = Math.max(0, Math.round(params.principalPaisa));
  const annualRateBps = Math.max(0, Math.round(params.annualRateBps));
  const count = Math.max(1, Math.round(params.durationCount));
  const serviceChargePaisa = Math.max(0, Math.round(params.serviceChargePaisa ?? 0));

  const periodsPerYear =
    params.frequency === 'daily'
      ? 365
      : params.frequency === 'weekly'
        ? 52
        : params.frequency === 'biweekly'
          ? 26
          : 12;

  const schedule: ScheduleItem[] = [];

  if (params.method === 'flat') {
    // Flat-rate formula: Interest = Principal * AnnualRate * DurationInYears
    // Using exact integer division with half-up rounding via BigInt
    const num = BigInt(principalPaisa) * BigInt(annualRateBps) * BigInt(count);
    const den = BigInt(10000) * BigInt(periodsPerYear);
    const totalInterestPaisa = Number((num + den / 2n) / den);
    const totalRepaymentPaisa = principalPaisa + totalInterestPaisa + serviceChargePaisa;

    const basePrincipal = Math.floor(principalPaisa / count);
    const baseInterest = Math.floor(totalInterestPaisa / count);
    const baseCharge = Math.floor(serviceChargePaisa / count);

    let principalRemaining = principalPaisa;
    let allocatedPrincipal = 0;
    let allocatedInterest = 0;
    let allocatedCharge = 0;

    for (let i = 0; i < count; i++) {
      const isLast = i === count - 1;
      const pPortion = isLast ? principalPaisa - allocatedPrincipal : basePrincipal;
      const iPortion = isLast ? totalInterestPaisa - allocatedInterest : baseInterest;
      const cPortion = isLast ? serviceChargePaisa - allocatedCharge : baseCharge;
      allocatedPrincipal += pPortion;
      allocatedInterest += iPortion;
      allocatedCharge += cPortion;
      principalRemaining -= pPortion;

      schedule.push({
        installmentNumber: i + 1,
        dueDate: addPeriodToISO(params.firstPaymentDateISO, params.frequency, i),
        duePaisa: pPortion + iPortion + cPortion,
        principalPortionPaisa: pPortion,
        interestPortionPaisa: iPortion,
        chargePortionPaisa: cPortion,
        remainingPrincipalAfterPaisa: Math.max(0, principalRemaining),
      });
    }

    return {
      principalPaisa,
      interestPaisa: totalInterestPaisa,
      serviceChargePaisa,
      totalRepaymentPaisa,
      installmentCount: count,
      baseInstallmentPaisa: schedule[0]?.duePaisa ?? 0,
      finalInstallmentPaisa: schedule[schedule.length - 1]?.duePaisa ?? 0,
      firstDueDate: schedule[0]?.dueDate ?? params.firstPaymentDateISO,
      finalDueDate: schedule[schedule.length - 1]?.dueDate ?? params.firstPaymentDateISO,
      schedule,
    };
  }

  // Reducing Balance method
  // Periodic rate r = annualRateBps / (10000 * periodsPerYear)
  const periodicRate = annualRateBps / (10000 * periodsPerYear);
  let targetPmtPaisa: number;
  if (periodicRate === 0) {
    targetPmtPaisa = Math.floor(principalPaisa / count);
  } else {
    const factor = Math.pow(1 + periodicRate, count);
    const rawEmi = (principalPaisa * periodicRate * factor) / (factor - 1);
    targetPmtPaisa = Math.round(rawEmi);
  }

  const baseCharge = Math.floor(serviceChargePaisa / count);
  let allocatedCharge = 0;
  let principalRemaining = principalPaisa;
  let totalInterestPaisa = 0;

  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    const cPortion = isLast ? serviceChargePaisa - allocatedCharge : baseCharge;
    allocatedCharge += cPortion;

    // Integer paisa interest on remaining balance
    const iPortion = Math.round((principalRemaining * annualRateBps) / (10000 * periodsPerYear));
    let pPortion = isLast ? principalRemaining : Math.max(0, targetPmtPaisa - iPortion);
    if (pPortion > principalRemaining) {
      pPortion = principalRemaining;
    }
    principalRemaining -= pPortion;
    totalInterestPaisa += iPortion;

    schedule.push({
      installmentNumber: i + 1,
      dueDate: addPeriodToISO(params.firstPaymentDateISO, params.frequency, i),
      duePaisa: pPortion + iPortion + cPortion,
      principalPortionPaisa: pPortion,
      interestPortionPaisa: iPortion,
      chargePortionPaisa: cPortion,
      remainingPrincipalAfterPaisa: Math.max(0, principalRemaining),
    });
  }

  const totalRepaymentPaisa = principalPaisa + totalInterestPaisa + serviceChargePaisa;

  return {
    principalPaisa,
    interestPaisa: totalInterestPaisa,
    serviceChargePaisa,
    totalRepaymentPaisa,
    installmentCount: count,
    baseInstallmentPaisa: schedule[0]?.duePaisa ?? 0,
    finalInstallmentPaisa: schedule[schedule.length - 1]?.duePaisa ?? 0,
    firstDueDate: schedule[0]?.dueDate ?? params.firstPaymentDateISO,
    finalDueDate: schedule[schedule.length - 1]?.dueDate ?? params.firstPaymentDateISO,
    schedule,
  };
}

/**
 * Allocates a partial or full payment across ordered unpaid installments in integer paisa.
 */
export function allocatePaymentAcrossInstallments(
  paymentPaisa: number,
  installments: Array<{
    id: string;
    duePaisa: number;
    paidPaisa: number;
    remainingPaisa: number;
    principalPortionPaisa: number;
    interestPortionPaisa: number;
    status: string;
  }>
): {
  allocations: Array<{
    id: string;
    appliedPaisa: number;
    newPaidPaisa: number;
    newRemainingPaisa: number;
    newStatus: 'partially_paid' | 'paid';
    principalAppliedPaisa: number;
    interestAppliedPaisa: number;
  }>;
  totalPrincipalAppliedPaisa: number;
  totalInterestAppliedPaisa: number;
  unappliedExcessPaisa: number;
} {
  let remainingToApply = Math.max(0, Math.round(paymentPaisa));
  let totalPrincipalAppliedPaisa = 0;
  let totalInterestAppliedPaisa = 0;
  const allocations: Array<{
    id: string;
    appliedPaisa: number;
    newPaidPaisa: number;
    newRemainingPaisa: number;
    newStatus: 'partially_paid' | 'paid';
    principalAppliedPaisa: number;
    interestAppliedPaisa: number;
  }> = [];

  for (const inst of installments) {
    if (remainingToApply <= 0) break;
    if (inst.remainingPaisa <= 0 || inst.status === 'paid' || inst.status === 'waived') continue;

    const applied = Math.min(remainingToApply, inst.remainingPaisa);
    remainingToApply -= applied;
    const newPaid = inst.paidPaisa + applied;
    const newRem = inst.remainingPaisa - applied;

    // Proportional principal vs interest split using exact integer ratio
    const dueTotal = Math.max(1, inst.duePaisa);
    const interestTarget = Math.round((applied * inst.interestPortionPaisa) / dueTotal);
    const interestApplied = Math.min(applied, interestTarget);
    const principalApplied = applied - interestApplied;

    totalPrincipalAppliedPaisa += principalApplied;
    totalInterestAppliedPaisa += interestApplied;

    allocations.push({
      id: inst.id,
      appliedPaisa: applied,
      newPaidPaisa: newPaid,
      newRemainingPaisa: newRem,
      newStatus: newRem === 0 ? 'paid' : 'partially_paid',
      principalAppliedPaisa: principalApplied,
      interestAppliedPaisa: interestApplied,
    });
  }

  return {
    allocations,
    totalPrincipalAppliedPaisa,
    totalInterestAppliedPaisa,
    unappliedExcessPaisa: remainingToApply,
  };
}

export function generateUniqueRef(prefix: string): string {
  const year = new Date().getFullYear();
  const rand = Math.floor(100000 + Math.random() * 900000);
  const ts = Date.now().toString(36).toUpperCase().slice(-4);
  return `${prefix}-${year}-${rand}${ts}`;
}
