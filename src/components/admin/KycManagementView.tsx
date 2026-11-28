import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { reviewKycSubmission } from '../../services/firestoreService';
import type { CustomerProfile, KycStatus, KycSubmission } from '../../types/models';
import { formatBDT, formatDateDDMMYYYY } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const KycManagementView: React.FC<{
  submissions: KycSubmission[];
  profiles: CustomerProfile[];
}> = ({ submissions, profiles }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const [filter, setFilter] = useState<'all' | KycStatus>('all');
  const [selectedUid, setSelectedUid] = useState<string>(submissions[0]?.uid || '');
  const [rejectionReason, setRejectionReason] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return submissions;
    return submissions.filter((s) => s.status === filter);
  }, [submissions, filter]);

  const active = useMemo(
    () => filtered.find((s) => s.uid === selectedUid) || filtered[0] || null,
    [filtered, selectedUid]
  );

  const activeProfile = useMemo(
    () => (active ? profiles.find((p) => p.uid === active.uid) || null : null),
    [active, profiles]
  );

  const handleDecision = async (
    decision: Extract<KycStatus, 'under_review' | 'approved' | 'rejected' | 'resubmission_required'>
  ) => {
    if (!active || !userAccount) return;
    if ((decision === 'rejected' || decision === 'resubmission_required') && !rejectionReason.trim()) {
      setFeedback(lang === 'bn' ? 'বাতিল বা সংশোধনের কারণ লিখুন।' : 'Please enter a reason for rejection or correction.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await reviewKycSubmission({
        customerUid: active.uid,
        decision,
        rejectionReason: rejectionReason.trim(),
        internalNotes: internalNotes.trim(),
        reviewerUid: userAccount.uid,
        reviewerRole: userAccount.role,
      });
      setFeedback(`KYC status updated to ${decision}.`);
      setRejectionReason('');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to update KYC');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'গ্রাহক KYC যাচাইকরণ' : 'KYC Verification Queue'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'জাতীয় পরিচয়পত্র ও ১৫ সেকেন্ডের ফেস ভিডিও যাচাই করুন'
              : 'Inspect NID front/back photos and 15-second live verification video'}
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | KycStatus)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">All ({submissions.length})</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="resubmission_required">Correction Needed</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No KYC submissions found</div>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.uid}
                  type="button"
                  onClick={() => {
                    setSelectedUid(item.uid);
                    setInternalNotes(item.internalNotes || '');
                    setFeedback(null);
                  }}
                  className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors ${
                    active?.uid === item.uid ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                      {item.customerName}
                    </span>
                    <StatusText status={item.status} />
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-1">
                    NID: {item.nidNumber} · {formatDateDDMMYYYY(item.submittedAt as string)}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-8">
          {active ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{active.customerName}</h3>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">
                    NID: {active.nidNumber} · UID: {active.uid}
                  </div>
                </div>
                <StatusText status={active.status} />
              </div>

              {activeProfile && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-900/60 rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Father / Mother</span>
                    <div className="font-medium mt-0.5">{activeProfile.fatherName} / {activeProfile.motherName}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Mobile</span>
                    <div className="font-mono font-medium mt-0.5">{activeProfile.mobile}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Monthly Income</span>
                    <div className="font-mono font-medium mt-0.5">{formatBDT(activeProfile.monthlyIncomePaisa)}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Occupation</span>
                    <div className="font-medium mt-0.5">{activeProfile.occupation}</div>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">Address</span>
                    <div className="font-medium mt-0.5">
                      {activeProfile.presentAddress} ({activeProfile.upazila}, {activeProfile.district})
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500">NID Front</div>
                  <img
                    src={active.nidFrontUrl}
                    alt="NID Front"
                    className="w-full h-44 object-cover rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500">NID Back</div>
                  <img
                    src={active.nidBackUrl}
                    alt="NID Back"
                    className="w-full h-44 object-cover rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-500">15s Live Face Video</div>
                  <video
                    src={active.faceVideoUrl}
                    controls
                    className="w-full h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-black object-cover"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    {lang === 'bn' ? 'বাতিল / সংশোধনের কারণ' : 'Rejection / Correction Reason'}
                  </label>
                  <input
                    type="text"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Required when rejecting or requesting resubmission"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    {lang === 'bn' ? 'অভ্যন্তরীণ নোট' : 'Internal Reviewer Notes'}
                  </label>
                  <input
                    type="text"
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Private staff verification note"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision('approved')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'KYC অনুমোদন করুন' : 'Approve KYC'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision('under_review')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Under Review
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision('resubmission_required')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Request Correction
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDecision('rejected')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 whitespace-nowrap disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject KYC
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-12 text-center text-xs text-slate-500">
              Select a KYC submission to inspect documents
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
