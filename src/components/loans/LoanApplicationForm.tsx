import React, { useState } from 'react';
import { CheckCircle2, FileCheck, ShieldAlert, Upload } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { uploadFileToStorage } from '../../lib/firebase';
import { acceptModifiedLoanTerms, submitLoanApplication } from '../../services/firestoreService';
import type {
  CalculationMethod,
  LoanApplication,
  LoanCategory,
  LoanProduct,
  RepaymentFrequency,
} from '../../types/models';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO, toPaisa, validateBDPhone, validateNID } from '../../utils/finance';
import { StatusText } from '../common/StatusText';
import { LoanCalculator } from './LoanCalculator';

const DOC_TYPES = [
  { key: 'photograph', labelBn: 'গ্রাহকের ছবি', labelEn: 'Photograph' },
  { key: 'handwritten_app', labelBn: 'হাতে লেখা আবেদন', labelEn: 'Handwritten Application' },
  { key: 'income_proof', labelBn: 'আয়ের প্রমাণ / বেতন সনদ', labelEn: 'Income Proof / Salary Cert' },
  { key: 'business_docs', labelBn: 'ব্যবসায়িক কাগজ / ট্রেড লাইসেন্স', labelEn: 'Business Docs / Trade License' },
  { key: 'utility_bill', labelBn: 'বিদ্যুৎ/গ্যাস বিল ও ঠিকানার প্রমাণ', labelEn: 'Utility Bill / Address Proof' },
  { key: 'guarantor_docs', labelBn: 'জামিনদারের কাগজপত্র', labelEn: 'Guarantor Documents' },
];

export const LoanApplicationForm: React.FC<{
  products: LoanProduct[];
  applications: LoanApplication[];
  onGoToKyc: () => void;
}> = ({ products, applications, onGoToKyc }) => {
  const { userAccount } = useAuth();
  const { lang, t } = useI18n();

  const [category, setCategory] = useState<LoanCategory>('personal');
  const [requestedAmountBDT, setRequestedAmountBDT] = useState('25000');
  const [purpose, setPurpose] = useState('');
  const [frequency, setFrequency] = useState<RepaymentFrequency>('monthly');
  const [durationCount, setDurationCount] = useState(12);
  const [preferredFirstDate, setPreferredFirstDate] = useState(getTodayDhakaISO());
  const [method, setMethod] = useState<CalculationMethod>('flat');
  const [annualRatePercent, setAnnualRatePercent] = useState('12');

  const [monthlyIncomeBDT, setMonthlyIncomeBDT] = useState('');
  const [monthlyExpensesBDT, setMonthlyExpensesBDT] = useState('');
  const [existingLoanDetails, setExistingLoanDetails] = useState('');
  const [employmentOrBusinessInfo, setEmploymentOrBusinessInfo] = useState('');

  // Guarantor
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorMobile, setGuarantorMobile] = useState('');
  const [guarantorNid, setGuarantorNid] = useState('');
  const [guarantorRelationship, setGuarantorRelationship] = useState('');
  const [guarantorAddress, setGuarantorAddress] = useState('');
  const [guarantorOccupation, setGuarantorOccupation] = useState('');
  const [guarantorIncomeBDT, setGuarantorIncomeBDT] = useState('');
  const [guarantorConsent, setGuarantorConsent] = useState(false);

  const [docFiles, setDocFiles] = useState<Record<string, File>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  const isKycApproved = userAccount?.kycStatus === 'approved';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    setError(null);
    setSuccessId(null);

    if (!isKycApproved) {
      setError(t('kycRequiredNotice'));
      return;
    }
    const reqPaisa = toPaisa(requestedAmountBDT);
    if (reqPaisa <= 0) {
      setError('Enter a valid requested loan amount.');
      return;
    }
    if (purpose.trim().length < 3) {
      setError('Please describe the loan purpose.');
      return;
    }
    if (guarantorName.trim().length < 2 || !validateBDPhone(guarantorMobile).valid || !validateNID(guarantorNid)) {
      setError('Enter valid guarantor name, Bangladeshi mobile, and 10/13/17-digit NID.');
      return;
    }
    if (!guarantorConsent) {
      setError('Explicit guarantor consent must be confirmed.');
      return;
    }

    setBusy(true);
    try {
      const uploadedDocs: Record<string, string> = {};
      const entries = Object.entries(docFiles);
      for (const [docKey, file] of entries) {
        const url = await uploadFileToStorage(
          `loan_docs/${userAccount.uid}/${Date.now()}_${docKey}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
          file
        );
        uploadedDocs[docKey] = url;
      }

      const appId = await submitLoanApplication({
        customerUid: userAccount.uid,
        customerName: userAccount.fullName,
        category,
        purpose: purpose.trim(),
        requestedAmountPaisa: reqPaisa,
        annualRateBps: Math.round((Number(annualRatePercent) || 12) * 100),
        calculationMethod: method,
        frequency,
        durationCount,
        preferredFirstDate,
        monthlyIncomePaisa: toPaisa(monthlyIncomeBDT || '0'),
        monthlyExpensesPaisa: toPaisa(monthlyExpensesBDT || '0'),
        existingLoanDetails: existingLoanDetails.trim(),
        employmentOrBusinessInfo: employmentOrBusinessInfo.trim(),
        guarantorName: guarantorName.trim(),
        guarantorMobile: validateBDPhone(guarantorMobile).normalized,
        guarantorNid: guarantorNid.trim(),
        guarantorRelationship: guarantorRelationship.trim() || 'Relative',
        guarantorAddress: guarantorAddress.trim(),
        guarantorOccupation: guarantorOccupation.trim(),
        guarantorIncomePaisa: toPaisa(guarantorIncomeBDT || '0'),
        guarantorConsent,
        documentUrls: uploadedDocs,
      });

      setSuccessId(appId);
      setPurpose('');
      setDocFiles({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit loan application.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {!isKycApproved && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t('kycRequiredNotice')}</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Current KYC Status: <strong>{userAccount?.kycStatus}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToKyc}
            className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
          >
            {t('myKyc')}
          </button>
        </div>
      )}

      {/* Existing Applications */}
      {applications.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'আপনার ঋণের আবেদনসমূহ' : 'Your Loan Applications'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-4">Application ID</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4 text-right">Requested</th>
                  <th className="py-2.5 pr-4 text-right">Approved</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                {applications.map((app) => {
                  const needsConsent =
                    app.status === 'approved' &&
                    app.approvedAmountPaisa &&
                    app.approvedAmountPaisa !== app.requestedAmountPaisa &&
                    !app.customerConsentForModifiedAmount;

                  return (
                    <tr key={app.applicationId}>
                      <td className="py-3 pr-4 font-semibold">{app.applicationId}</td>
                      <td className="py-3 pr-4 font-sans capitalize">{app.category}</td>
                      <td className="py-3 pr-4 text-right">{formatBDT(app.requestedAmountPaisa)}</td>
                      <td className="py-3 pr-4 text-right">
                        {app.approvedAmountPaisa ? formatBDT(app.approvedAmountPaisa) : '—'}
                      </td>
                      <td className="py-3 pr-4 font-sans">
                        <StatusText status={app.status} />
                      </td>
                      <td className="py-3 text-right font-sans">
                        {needsConsent && (
                          <button
                            type="button"
                            onClick={() => userAccount && acceptModifiedLoanTerms(app.applicationId, userAccount.uid)}
                            className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                          >
                            {lang === 'bn' ? 'পরিবর্তিত পরিমাণ সম্মতি দিন' : 'Accept Modified Amount'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <LoanCalculator
        products={products}
        compact
        onApplyWithTerms={(terms) => {
          setRequestedAmountBDT(terms.amountBDT);
          setAnnualRatePercent(terms.annualRatePercent);
          setMethod(terms.method);
          setDurationCount(terms.durationCount);
          setFrequency(terms.frequency);
          setPreferredFirstDate(terms.firstDate);
        }}
      />

      {/* Loan Application Form */}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'নতুন ঋণের আবেদন ফর্ম' : 'Loan Application Form'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'জামিনদারের তথ্য ও সম্মতি সহ সম্পূর্ণ আবেদন জমা দিন' : 'Complete loan details, supporting documents, and guarantor consent'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
        {successId && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Application <strong>{successId}</strong> submitted successfully on {formatDateDDMMYYYY(new Date())}.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Loan Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as LoanCategory)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm">
              <option value="personal">Personal Loan</option>
              <option value="business">Business Loan</option>
              <option value="emergency">Emergency Loan</option>
              <option value="household">Household Loan</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Requested Amount (৳) *</label>
            <input type="number" min="500" value={requestedAmountBDT} onChange={(e) => setRequestedAmountBDT(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Repayment Frequency</label>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as RepaymentFrequency)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm">
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Duration (Installments)</label>
            <input type="number" min="1" max="365" value={durationCount} onChange={(e) => setDurationCount(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Preferred First Payment Date</label>
            <input type="date" value={preferredFirstDate} onChange={(e) => setPreferredFirstDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Loan Purpose *</label>
            <input type="text" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Working capital / Inventory" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Income (৳)</label>
            <input type="number" min="0" value={monthlyIncomeBDT} onChange={(e) => setMonthlyIncomeBDT(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Expenses (৳)</label>
            <input type="number" min="0" value={monthlyExpensesBDT} onChange={(e) => setMonthlyExpensesBDT(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Employment / Business Info *</label>
            <input type="text" value={employmentOrBusinessInfo} onChange={(e) => setEmploymentOrBusinessInfo(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-medium text-slate-500 mb-1">Existing Loan Details (if any)</label>
            <input type="text" value={existingLoanDetails} onChange={(e) => setExistingLoanDetails(e.target.value)} placeholder="None or specify active obligations" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" />
          </div>
        </div>

        {/* Supporting Documents */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'প্রয়োজনীয় কাগজপত্র সংযুক্তি' : 'Supporting Documents Upload'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DOC_TYPES.map((d) => (
              <label key={d.key} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 text-xs">
                <span className="truncate">{lang === 'bn' ? d.labelBn : d.labelEn}</span>
                {docFiles[d.key] ? (
                  <span className="inline-flex items-center gap-1 text-emerald-500 font-medium shrink-0">
                    <FileCheck className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-blue-500 shrink-0">
                    <Upload className="w-3.5 h-3.5" /> Attach
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setDocFiles((prev) => ({ ...prev, [d.key]: f }));
                  }}
                />
              </label>
            ))}
          </div>
        </div>

        {/* Guarantor Info */}
        <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'জামিনদারের তথ্য (Guarantor)' : 'Guarantor Information'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor Full Name *</label>
              <input type="text" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor Mobile (BD) *</label>
              <input type="tel" value={guarantorMobile} onChange={(e) => setGuarantorMobile(e.target.value)} placeholder="017XXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor NID *</label>
              <input type="text" value={guarantorNid} onChange={(e) => setGuarantorNid(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Relationship *</label>
              <input type="text" value={guarantorRelationship} onChange={(e) => setGuarantorRelationship(e.target.value)} placeholder="Brother / Spouse / Partner" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor Occupation</label>
              <input type="text" value={guarantorOccupation} onChange={(e) => setGuarantorOccupation(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor Income (৳)</label>
              <input type="number" min="0" value={guarantorIncomeBDT} onChange={(e) => setGuarantorIncomeBDT(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-slate-500 mb-1">Guarantor Address *</label>
              <input type="text" value={guarantorAddress} onChange={(e) => setGuarantorAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={guarantorConsent}
              onChange={(e) => setGuarantorConsent(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-600"
            />
            <span>
              {lang === 'bn'
                ? 'জামিনদার এই ঋণের শর্তাবলী জেনেছেন এবং স্বেচ্ছায় জামিনদার হতে সম্মতি দিয়েছেন।'
                : 'I confirm the guarantor has reviewed these terms and given explicit consent to act as guarantor.'}
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={busy || !isKycApproved}
          className="px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {busy ? 'Submitting...' : lang === 'bn' ? 'ঋণের আবেদন জমা দিন' : 'Submit Loan Application'}
        </button>
      </form>
    </div>
  );
};
