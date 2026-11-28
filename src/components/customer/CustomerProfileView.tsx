import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import type { CustomerProfile, KycSubmission } from '../../types/models';
import { formatBDT } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const CustomerProfileView: React.FC<{
  profile: CustomerProfile | null;
  kyc: KycSubmission | null;
}> = ({ profile, kyc }) => {
  const { userAccount } = useAuth();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{userAccount?.fullName}</h2>
            <div className="text-xs font-mono text-slate-500">
              {userAccount?.customerCode} · {userAccount?.email}
            </div>
          </div>
          <StatusText status={userAccount?.kycStatus || 'not_started'} />
        </div>

        {profile ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div><span className="text-slate-500">Legal Name:</span> <div className="font-semibold mt-0.5">{profile.fullLegalName}</div></div>
            <div><span className="text-slate-500">Father / Mother:</span> <div className="font-semibold mt-0.5">{profile.fatherName} / {profile.motherName}</div></div>
            <div><span className="text-slate-500">NID Number:</span> <div className="font-mono font-semibold mt-0.5">{profile.nidNumber}</div></div>
            <div><span className="text-slate-500">Mobile:</span> <div className="font-mono font-semibold mt-0.5">{profile.mobile}</div></div>
            <div><span className="text-slate-500">Occupation & Income:</span> <div className="font-semibold mt-0.5">{profile.occupation} · {formatBDT(profile.monthlyIncomePaisa)}</div></div>
            <div><span className="text-slate-500">Region:</span> <div className="font-semibold mt-0.5">{profile.upazila}, {profile.district}, {profile.division}</div></div>
            <div className="sm:col-span-3"><span className="text-slate-500">Present Address:</span> <div className="font-semibold mt-0.5">{profile.presentAddress}</div></div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">Complete your KYC profile to populate demographic and address details.</p>
        )}
      </div>

      {kyc && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
          <h3 className="text-sm font-semibold">Submitted KYC Media</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <img src={kyc.nidFrontUrl} alt="NID Front" className="w-full h-40 object-cover rounded-xl border border-slate-200 dark:border-slate-800" />
            <img src={kyc.nidBackUrl} alt="NID Back" className="w-full h-40 object-cover rounded-xl border border-slate-200 dark:border-slate-800" />
            <video src={kyc.faceVideoUrl} controls className="w-full h-40 rounded-xl border border-slate-200 dark:border-slate-800 bg-black" />
          </div>
        </div>
      )}
    </div>
  );
};
