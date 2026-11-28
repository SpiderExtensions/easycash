import React, { useMemo, useState } from 'react';
import { Calculator } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { CalculationMethod, LoanProduct, RepaymentFrequency } from '../../types/models';
import { calculateLoanSchedule, formatBDT, formatDateDDMMYYYY, getTodayDhakaISO, toPaisa } from '../../utils/finance';

export const LoanCalculator: React.FC<{
  products?: LoanProduct[];
  compact?: boolean;
  onApplyWithTerms?: (terms: {
    amountBDT: string;
    annualRatePercent: string;
    method: CalculationMethod;
    durationCount: number;
    frequency: RepaymentFrequency;
    firstDate: string;
  }) => void;
}> = ({ products = [], compact = false, onApplyWithTerms }) => {
  const { lang } = useI18n();
  const [amountBDT, setAmountBDT] = useState('25000');
  const [annualRatePercent, setAnnualRatePercent] = useState('12');
  const [method, setMethod] = useState<CalculationMethod>('flat');
  const [durationCount, setDurationCount] = useState(12);
  const [frequency, setFrequency] = useState<RepaymentFrequency>('monthly');
  const [firstDate, setFirstDate] = useState(getTodayDhakaISO());
  const [serviceChargeBDT, setServiceChargeBDT] = useState('150');

  const calc = useMemo(() => {
    const principalPaisa = toPaisa(amountBDT);
    const rateNum = Number(annualRatePercent);
    const annualRateBps = Number.isFinite(rateNum) ? Math.max(0, Math.round(rateNum * 100)) : 1200;
    const chargePaisa = toPaisa(serviceChargeBDT);

    return calculateLoanSchedule({
      principalPaisa,
      annualRateBps,
      method,
      durationCount: Math.max(1, Math.min(365, durationCount)),
      frequency,
      firstPaymentDateISO: firstDate || getTodayDhakaISO(),
      serviceChargePaisa: chargePaisa,
    });
  }, [amountBDT, annualRatePercent, method, durationCount, frequency, firstDate, serviceChargeBDT]);

  const applyPreset = (p: LoanProduct) => {
    setAnnualRatePercent(String(p.annualRateBps / 100));
    setMethod(p.calculationMethod);
    setServiceChargeBDT(String(p.serviceChargePaisa / 100));
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'স্বচ্ছ ঋণ ও কিস্তি ক্যালকুলেটর' : 'Loan & Installment Schedule Calculator'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'উদাহরণস্বরূপ ১২% বার্ষিক হার (কনফিগারযোগ্য) · পয়সা-সঠিক হিসাব'
                : 'Illustrative 12% configurable rate · Exact integer minor-unit arithmetic'}
            </p>
          </div>
        </div>

        {products.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {products.filter((p) => p.active).slice(0, 4).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
              >
                {lang === 'bn' ? p.nameBn : p.nameEn}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="calc-amount" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'ঋণের পরিমাণ (৳)' : 'Principal Amount (৳)'}
            </label>
            <input
              id="calc-amount"
              type="number"
              min="500"
              step="500"
              value={amountBDT}
              onChange={(e) => setAmountBDT(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="calc-rate" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'বার্ষিক হার (%)' : 'Annual Rate (%)'}
            </label>
            <input
              id="calc-rate"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={annualRatePercent}
              onChange={(e) => setAnnualRatePercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="calc-charge" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'সার্ভিস চার্জ (৳)' : 'Disclosed Charges (৳)'}
            </label>
            <input
              id="calc-charge"
              type="number"
              min="0"
              step="50"
              value={serviceChargeBDT}
              onChange={(e) => setServiceChargeBDT(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="calc-method" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'হিসাব পদ্ধতি' : 'Calculation Method'}
            </label>
            <select
              id="calc-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as CalculationMethod)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="flat">{lang === 'bn' ? 'ফ্ল্যাট রেট (Flat Rate)' : 'Flat Rate'}</option>
              <option value="reducing">{lang === 'bn' ? 'রিডিউসিং ব্যালেন্স (Reducing)' : 'Reducing Balance'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="calc-freq" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'কিস্তির ধরন' : 'Repayment Frequency'}
            </label>
            <select
              id="calc-freq"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RepaymentFrequency)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="daily">{lang === 'bn' ? 'দৈনিক (Daily)' : 'Daily'}</option>
              <option value="weekly">{lang === 'bn' ? 'সাপ্তাহিক (Weekly)' : 'Weekly'}</option>
              <option value="biweekly">{lang === 'bn' ? 'পাক্ষিক (Biweekly)' : 'Biweekly'}</option>
              <option value="monthly">{lang === 'bn' ? 'মাসিক (Monthly)' : 'Monthly'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="calc-duration" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'কিস্তির সংখ্যা' : 'Number of Installments'}
            </label>
            <input
              id="calc-duration"
              type="number"
              min="1"
              max="365"
              value={durationCount}
              onChange={(e) => setDurationCount(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white font-mono tabular-nums text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="calc-first-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {lang === 'bn' ? 'প্রথম কিস্তির তারিখ' : 'First Payment Date'}
            </label>
            <input
              id="calc-first-date"
              type="date"
              value={firstDate}
              onChange={(e) => setFirstDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {onApplyWithTerms && (
            <div className="sm:col-span-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  onApplyWithTerms({
                    amountBDT,
                    annualRatePercent,
                    method,
                    durationCount,
                    frequency,
                    firstDate,
                  })
                }
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                {lang === 'bn' ? 'এই শর্তে ঋণের আবেদন করুন' : 'Apply with These Terms'}
              </button>
            </div>
          )}
        </div>

        {/* Summary & Schedule */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মূল টাকা' : 'Principal'}</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatBDT(calc.principalPaisa)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মোট মুনাফা' : 'Interest'}</div>
              <div className="text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
                {formatBDT(calc.interestPaisa)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'মোট পরিশোধ' : 'Total Repayment'}</div>
              <div className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatBDT(calc.totalRepaymentPaisa)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{lang === 'bn' ? 'প্রতি কিস্তি' : 'Installment'}</div>
              <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatBDT(calc.baseInstallmentPaisa)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              {lang === 'bn' ? 'প্রথম তারিখ:' : 'First Due:'} {formatDateDDMMYYYY(calc.firstDueDate)}
            </span>
            <span>
              {lang === 'bn' ? 'শেষ তারিখ:' : 'Final Due:'} {formatDateDDMMYYYY(calc.finalDueDate)}
            </span>
            {calc.finalInstallmentPaisa !== calc.baseInstallmentPaisa && (
              <span>
                {lang === 'bn' ? 'শেষ কিস্তি (সমন্বিত):' : 'Final Inst.:'} {formatBDT(calc.finalInstallmentPaisa)}
              </span>
            )}
          </div>

          <div className={`${compact ? 'max-h-56' : 'max-h-72'} overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl`}>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">{lang === 'bn' ? 'তারিখ' : 'Due Date'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{lang === 'bn' ? 'কিস্তি' : 'Due'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{lang === 'bn' ? 'আসল' : 'Principal'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{lang === 'bn' ? 'মুনাফা' : 'Interest'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{lang === 'bn' ? 'অবশিষ্ট' : 'Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                {calc.schedule.map((row) => (
                  <tr key={row.installmentNumber} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-3 text-slate-500">{row.installmentNumber}</td>
                    <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{formatDateDDMMYYYY(row.dueDate)}</td>
                    <td className="py-2 px-3 text-right font-medium text-slate-900 dark:text-white">{formatBDT(row.duePaisa)}</td>
                    <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">{formatBDT(row.principalPortionPaisa)}</td>
                    <td className="py-2 px-3 text-right text-blue-600 dark:text-blue-400">{formatBDT(row.interestPortionPaisa)}</td>
                    <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">{formatBDT(row.remainingPrincipalAfterPaisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
