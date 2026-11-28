import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, FileImage, RefreshCw, Upload, Video } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { uploadFileToStorage } from '../../lib/firebase';
import { submitKycApplication } from '../../services/firestoreService';
import type { CustomerProfile, KycSubmission } from '../../types/models';
import { BANGLADESH_DIVISIONS } from '../../utils/bangladeshGeo';
import { toPaisa, validateBDPhone, validateNID } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const KycWorkflow: React.FC<{
  existingProfile: CustomerProfile | null;
  existingKyc: KycSubmission | null;
}> = ({ existingProfile, existingKyc }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Step 1: Personal
  const [fullLegalName, setFullLegalName] = useState(existingProfile?.fullLegalName || userAccount?.fullName || '');
  const [fatherName, setFatherName] = useState(existingProfile?.fatherName || '');
  const [motherName, setMotherName] = useState(existingProfile?.motherName || '');
  const [dateOfBirth, setDateOfBirth] = useState(existingProfile?.dateOfBirth || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>(existingProfile?.gender || 'male');
  const [mobile, setMobile] = useState(existingProfile?.mobile || userAccount?.mobile || '');
  const [altMobile, setAltMobile] = useState(existingProfile?.altMobile || '');
  const [email, setEmail] = useState(existingProfile?.email || userAccount?.email || '');
  const [occupation, setOccupation] = useState(existingProfile?.occupation || '');
  const [monthlyIncomeBDT, setMonthlyIncomeBDT] = useState(
    existingProfile ? String(existingProfile.monthlyIncomePaisa / 100) : ''
  );
  const [maritalStatus, setMaritalStatus] = useState<'single' | 'married' | 'divorced' | 'widowed'>(
    existingProfile?.maritalStatus || 'single'
  );

  // Step 2: Address
  const [geoSearch, setGeoSearch] = useState('');
  const [division, setDivision] = useState(existingProfile?.division || 'Dhaka');
  const [district, setDistrict] = useState(existingProfile?.district || 'Dhaka');
  const [upazila, setUpazila] = useState(existingProfile?.upazila || 'Dhanmondi');
  const [unionWard, setUnionWard] = useState(existingProfile?.unionWard || '');
  const [villageArea, setVillageArea] = useState(existingProfile?.villageArea || '');
  const [postalCode, setPostalCode] = useState(existingProfile?.postalCode || '');
  const [presentAddress, setPresentAddress] = useState(existingProfile?.presentAddress || '');
  const [permanentAddress, setPermanentAddress] = useState(existingProfile?.permanentAddress || '');

  // Step 3: NID
  const [nidNumber, setNidNumber] = useState(existingProfile?.nidNumber || existingKyc?.nidNumber || '');
  const [nidFrontFile, setNidFrontFile] = useState<Blob | null>(null);
  const [nidFrontPreview, setNidFrontPreview] = useState(existingKyc?.nidFrontUrl || '');
  const [nidBackFile, setNidBackFile] = useState<Blob | null>(null);
  const [nidBackPreview, setNidBackPreview] = useState(existingKyc?.nidBackUrl || '');
  const [activeCamTarget, setActiveCamTarget] = useState<'front' | 'back' | null>(null);
  const photoVideoRef = useRef<HTMLVideoElement | null>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);

  // Step 4: 15s Face Video
  const [faceVideoBlob, setFaceVideoBlob] = useState<Blob | null>(null);
  const [faceVideoPreview, setFaceVideoPreview] = useState(existingKyc?.faceVideoUrl || '');
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(15);
  const faceVideoElRef = useRef<HTMLVideoElement | null>(null);
  const faceStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      photoStreamRef.current?.getTracks().forEach((t) => t.stop());
      faceStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const currentDivObj = useMemo(
    () => BANGLADESH_DIVISIONS.find((d) => d.name === division) || BANGLADESH_DIVISIONS[0],
    [division]
  );

  const filteredDistricts = useMemo(() => {
    const q = geoSearch.trim().toLowerCase();
    if (!q) return currentDivObj.districts;
    return currentDivObj.districts.filter(
      (dist) =>
        dist.name.toLowerCase().includes(q) ||
        dist.upazilas.some((u) => u.toLowerCase().includes(q))
    );
  }, [currentDivObj, geoSearch]);

  const currentDistObj = useMemo(
    () => currentDivObj.districts.find((d) => d.name === district) || currentDivObj.districts[0],
    [currentDivObj, district]
  );

  const startPhotoCamera = async (target: 'front' | 'back') => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      photoStreamRef.current = stream;
      setActiveCamTarget(target);
      setTimeout(() => {
        if (photoVideoRef.current) {
          photoVideoRef.current.srcObject = stream;
          photoVideoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      setError(
        lang === 'bn'
          ? 'ক্যামেরা চালু করা যায়নি। অনুগ্রহ করে গ্যালারি থেকে ফাইল আপলোড করুন।'
          : 'Camera permission unavailable. Please upload NID photo from your device.'
      );
    }
  };

  const capturePhotoFrame = () => {
    if (!photoVideoRef.current || !activeCamTarget) return;
    const video = photoVideoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 500;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      if (activeCamTarget === 'front') {
        setNidFrontFile(blob);
        setNidFrontPreview(url);
      } else {
        setNidBackFile(blob);
        setNidBackPreview(url);
      }
      photoStreamRef.current?.getTracks().forEach((t) => t.stop());
      setActiveCamTarget(null);
    }, 'image/jpeg', 0.85);
  };

  const startFaceRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
      faceStreamRef.current = stream;
      if (faceVideoElRef.current) {
        faceVideoElRef.current.srcObject = stream;
        faceVideoElRef.current.play().catch(() => {});
      }

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        setFaceVideoBlob(blob);
        setFaceVideoPreview(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (timerRef.current) window.clearInterval(timerRef.current);
      };

      setSecondsLeft(15);
      setRecording(true);
      recorder.start();

      let rem = 15;
      timerRef.current = window.setInterval(() => {
        rem -= 1;
        setSecondsLeft(rem);
        if (rem <= 0) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          if (recorder.state === 'recording') recorder.stop();
        }
      }, 1000);
    } catch {
      setError(
        lang === 'bn'
          ? 'ক্যামেরা/মাইক্রোফোন অনুমতি পাওয়া যায়নি। চাইলে আপনি রেকর্ড করা ছোট ভিডিও ফাইল আপলোড করতে পারেন।'
          : 'Camera/microphone unavailable. You may upload a short verification video file instead.'
      );
    }
  };

  const stopFaceRecordingEarly = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  const handleFileChange = (target: 'front' | 'back' | 'video', file: File | undefined) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('File exceeds 15MB limit.');
      return;
    }
    const url = URL.createObjectURL(file);
    if (target === 'front') {
      setNidFrontFile(file);
      setNidFrontPreview(url);
    } else if (target === 'back') {
      setNidBackFile(file);
      setNidBackPreview(url);
    } else {
      setFaceVideoBlob(file);
      setFaceVideoPreview(url);
    }
  };

  const handleSubmitAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    setError(null);
    setSuccessMsg(null);

    if (fullLegalName.trim().length < 2 || !fatherName.trim() || !motherName.trim() || !dateOfBirth) {
      setError(lang === 'bn' ? 'ব্যক্তিগত তথ্যের সব আবশ্যক ঘর পূরণ করুন।' : 'Please complete all required personal fields.');
      setStep(1);
      return;
    }
    const phoneCheck = validateBDPhone(mobile);
    if (!phoneCheck.valid) {
      setError(lang === 'bn' ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।' : 'Enter a valid Bangladeshi mobile number.');
      setStep(1);
      return;
    }
    if (!presentAddress.trim() || !permanentAddress.trim()) {
      setError(lang === 'bn' ? 'বর্তমান ও স্থায়ী ঠিকানা লিখুন।' : 'Present and permanent addresses are required.');
      setStep(2);
      return;
    }
    if (!validateNID(nidNumber)) {
      setError(lang === 'bn' ? '১০, ১৩ বা ১৭ সংখ্যার সঠিক NID নম্বর দিন।' : 'Enter a valid 10, 13, or 17-digit NID number.');
      setStep(3);
      return;
    }
    if ((!nidFrontFile && !nidFrontPreview) || (!nidBackFile && !nidBackPreview)) {
      setError(lang === 'bn' ? 'NID-এর সম্মুখ ও পেছনের ছবি দিন।' : 'Both NID Front and NID Back images are required.');
      setStep(3);
      return;
    }
    if (!faceVideoBlob && !faceVideoPreview) {
      setError(lang === 'bn' ? '১৫-সেকেন্ডের ফেস ভেরিফিকেশন ভিডিও দিন।' : '15-second face verification video is required.');
      setStep(4);
      return;
    }

    setBusy(true);
    try {
      const ts = Date.now();
      const frontUrl = nidFrontFile
        ? await uploadFileToStorage(`kyc/${userAccount.uid}/nid_front_${ts}.jpg`, nidFrontFile, 'image/jpeg')
        : nidFrontPreview;
      const backUrl = nidBackFile
        ? await uploadFileToStorage(`kyc/${userAccount.uid}/nid_back_${ts}.jpg`, nidBackFile, 'image/jpeg')
        : nidBackPreview;
      const videoUrl = faceVideoBlob
        ? await uploadFileToStorage(`kyc/${userAccount.uid}/face_video_${ts}.webm`, faceVideoBlob, 'video/webm')
        : faceVideoPreview;

      await submitKycApplication({
        uid: userAccount.uid,
        customerCode: userAccount.customerCode || `ECW-CUST-${userAccount.uid.slice(0, 6)}`,
        profile: {
          fullLegalName: fullLegalName.trim(),
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          dateOfBirth,
          gender,
          mobile: phoneCheck.normalized,
          altMobile: altMobile.trim(),
          email: email.trim(),
          occupation: occupation.trim() || 'Self-Employed',
          monthlyIncomePaisa: toPaisa(monthlyIncomeBDT || '0'),
          maritalStatus,
          division,
          district,
          upazila,
          unionWard: unionWard.trim(),
          villageArea: villageArea.trim(),
          postalCode: postalCode.trim(),
          presentAddress: presentAddress.trim(),
          permanentAddress: permanentAddress.trim(),
          nidNumber: nidNumber.trim(),
        },
        nidFrontUrl: frontUrl,
        nidBackUrl: backUrl,
        faceVideoUrl: videoUrl,
      });

      setSuccessMsg(
        lang === 'bn'
          ? 'আপনার KYC আবেদন সফলভাবে জমা হয়েছে। অ্যাডমিন ম্যানুয়ালি যাচাই করে অনুমোদন দেবেন।'
          : 'KYC submitted successfully! An administrator will manually review and verify your documents.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC upload failed. Please check Firebase Storage configuration.');
    } finally {
      setBusy(false);
    }
  };

  const kycStatus = existingKyc?.status || userAccount?.kycStatus || 'not_started';
  const isLockedApproved = kycStatus === 'approved';

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'গ্রাহক KYC যাচাইকরণ (NID ও ভিডিও)' : 'Customer KYC Verification'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'bn'
              ? 'ম্যানুয়াল অ্যাডমিনিস্ট্রেটিভ যাচাইকরণ · অনুমোদনের পর ঋণের আবেদন করা যাবে'
              : 'Manual administrative verification · Loan applications unlock upon approval'}
          </p>
        </div>
        <StatusText status={kycStatus} />
      </div>

      {existingKyc?.rejectionReason && kycStatus !== 'approved' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-300">
          <strong>{lang === 'bn' ? 'সংশোধন/বাতিলের কারণ:' : 'Reviewer Note:'}</strong> {existingKyc.rejectionReason}
        </div>
      )}

      {isLockedApproved ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 flex items-center gap-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 shrink-0" />
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">
              {lang === 'bn' ? 'আপনার KYC অনুমোদিত হয়েছে' : 'Your KYC is Approved'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              NID: <span className="font-mono">{existingKyc?.nidNumber}</span> · {existingProfile?.presentAddress}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitAll} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-6">
          {/* Step Nav */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            {[
              { id: 1 as const, label: lang === 'bn' ? '১. ব্যক্তিগত তথ্য' : '1. Personal Info' },
              { id: 2 as const, label: lang === 'bn' ? '২. ঠিকানা (বাংলাদেশ)' : '2. Address' },
              { id: 3 as const, label: lang === 'bn' ? '৩. NID ছবি' : '3. NID Photos' },
              { id: 4 as const, label: lang === 'bn' ? '৪. ১৫ সে. ভিডিও' : '4. 15s Video' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`py-2 px-3 rounded-lg text-xs font-semibold text-left transition-colors ${
                  step === s.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-600 dark:text-emerald-400">
              {successMsg}
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'পূর্ণ আইনগত নাম *' : 'Full Legal Name *'}</label>
                <input type="text" value={fullLegalName} onChange={(e) => setFullLegalName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'পিতার নাম *' : "Father's Name *"}</label>
                <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'মাতার নাম *' : "Mother's Name *"}</label>
                <input type="text" value={motherName} onChange={(e) => setMotherName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'জন্ম তারিখ *' : 'Date of Birth *'}</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'লিঙ্গ' : 'Gender'}</label>
                <select value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm">
                  <option value="male">{lang === 'bn' ? 'পুরুষ' : 'Male'}</option>
                  <option value="female">{lang === 'bn' ? 'নারী' : 'Female'}</option>
                  <option value="other">{lang === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'বৈবাহিক অবস্থা' : 'Marital Status'}</label>
                <select value={maritalStatus} onChange={(e) => setMaritalStatus(e.target.value as 'single' | 'married' | 'divorced' | 'widowed')} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm">
                  <option value="single">Single</option>
                  <option value="married">Married</option>
                  <option value="divorced">Divorced</option>
                  <option value="widowed">Widowed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}</label>
                <input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="017XXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'বিকল্প নম্বর' : 'Alternative Number'}</label>
                <input type="tel" value={altMobile} onChange={(e) => setAltMobile(e.target.value)} placeholder="018XXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'ইমেইল' : 'Email'}</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'পেশা *' : 'Occupation *'}</label>
                <input type="text" value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder={lang === 'bn' ? 'ক্ষুদ্র ব্যবসায়ী' : 'Small Business'} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'মাসিক আয় (৳)' : 'Monthly Income (৳)'}</label>
                <input type="number" min="0" value={monthlyIncomeBDT} onChange={(e) => setMonthlyIncomeBDT(e.target.value)} placeholder="25000" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'জেলা / উপজেলা দ্রুত খুঁজুন' : 'Search District / Upazila'}</label>
                <input
                  type="text"
                  value={geoSearch}
                  onChange={(e) => setGeoSearch(e.target.value)}
                  placeholder="Type district or upazila (e.g. Savar, Cumilla, Bogura)..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'বিভাগ' : 'Division'}</label>
                  <select
                    value={division}
                    onChange={(e) => {
                      const nextDiv = BANGLADESH_DIVISIONS.find((d) => d.name === e.target.value) || BANGLADESH_DIVISIONS[0];
                      setDivision(nextDiv.name);
                      setDistrict(nextDiv.districts[0].name);
                      setUpazila(nextDiv.districts[0].upazilas[0]);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm"
                  >
                    {BANGLADESH_DIVISIONS.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'জেলা' : 'District'}</label>
                  <select
                    value={district}
                    onChange={(e) => {
                      const nextDist = currentDivObj.districts.find((d) => d.name === e.target.value) || currentDivObj.districts[0];
                      setDistrict(nextDist.name);
                      setUpazila(nextDist.upazilas[0]);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm"
                  >
                    {filteredDistricts.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'উপজেলা / থানা' : 'Upazila / Thana'}</label>
                  <select value={upazila} onChange={(e) => setUpazila(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm">
                    {currentDistObj.upazilas.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'ইউনিয়ন / ওয়ার্ড' : 'Union / Ward'}</label>
                  <input type="text" value={unionWard} onChange={(e) => setUnionWard(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'গ্রাম / এলাকা' : 'Village / Area'}</label>
                  <input type="text" value={villageArea} onChange={(e) => setVillageArea(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'পোস্টাল কোড' : 'Postal Code'}</label>
                  <input type="text" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} placeholder="1205" className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono" />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'বর্তমান ঠিকানা *' : 'Present Address *'}</label>
                  <input type="text" value={presentAddress} onChange={(e) => setPresentAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'স্থায়ী ঠিকানা *' : 'Permanent Address *'}</label>
                  <input type="text" value={permanentAddress} onChange={(e) => setPermanentAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm" required />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">{lang === 'bn' ? 'জাতীয় পরিচয়পত্র নম্বর (NID) *' : 'National ID (NID) Number *'}</label>
                <input
                  type="text"
                  value={nidNumber}
                  onChange={(e) => setNidNumber(e.target.value)}
                  placeholder="10, 13, or 17 digit NID"
                  className="w-full max-w-md px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono"
                  required
                />
              </div>

              {activeCamTarget && (
                <div className="rounded-xl border border-blue-500/40 p-4 space-y-3 bg-slate-950">
                  <video ref={photoVideoRef} className="w-full max-w-md rounded-lg mx-auto" playsInline muted />
                  <div className="flex justify-center gap-3">
                    <button type="button" onClick={capturePhotoFrame} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                      Capture {activeCamTarget === 'front' ? 'NID Front' : 'NID Back'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        photoStreamRef.current?.getTracks().forEach((t) => t.stop());
                        setActiveCamTarget(null);
                      }}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { key: 'front' as const, label: lang === 'bn' ? 'NID সম্মুখ অংশ' : 'NID Front Image', preview: nidFrontPreview },
                  { key: 'back' as const, label: lang === 'bn' ? 'NID পেছনের অংশ' : 'NID Back Image', preview: nidBackPreview },
                ].map((item) => (
                  <div key={item.key} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="text-sm font-semibold">{item.label}</div>
                    {item.preview ? (
                      <img src={item.preview} alt={item.label} className="w-full h-44 object-cover rounded-lg border border-slate-200 dark:border-slate-700" />
                    ) : (
                      <div className="w-full h-44 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                        <FileImage className="w-6 h-6" />
                        <span>No image selected</span>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startPhotoCamera(item.key)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 text-xs font-medium hover:bg-blue-600/20"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        {item.preview ? 'Retake Camera' : 'Camera Capture'}
                      </button>
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                        <Upload className="w-3.5 h-3.5" />
                        {item.preview ? 'Replace File' : 'Upload Gallery'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileChange(item.key, e.target.files?.[0])}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="text-sm text-slate-600 dark:text-slate-300">
                {lang === 'bn'
                  ? 'আপনার মুখ স্পষ্টভাবে দেখিয়ে ১৫ সেকেন্ডের একটি ভিডিও রেকর্ড করুন বা আপলোড করুন।'
                  : 'Record a 15-second verification video showing your face clearly, or upload a short video clip.'}
              </div>

              {recording && (
                <div className="space-y-3 max-w-md">
                  <video ref={faceVideoElRef} className="w-full rounded-xl bg-black" playsInline muted />
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-red-500 font-semibold">Recording... {secondsLeft}s remaining</span>
                    <button type="button" onClick={stopFaceRecordingEarly} className="px-3 py-1 rounded bg-red-600 text-white">
                      Stop Now
                    </button>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-1000"
                      style={{ width: `${((15 - secondsLeft) / 15) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {!recording && faceVideoPreview && (
                <div className="max-w-md space-y-2">
                  <video src={faceVideoPreview} controls className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-black" />
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={recording}
                  onClick={startFaceRecording}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  {faceVideoPreview ? <RefreshCw className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                  {faceVideoPreview ? 'Retake 15s Video' : 'Record 15s Verification Video'}
                </button>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Upload className="w-4 h-4" />
                  Upload Video File
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => handleFileChange('video', e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Footer Step Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
            >
              {lang === 'bn' ? 'পূর্ববর্তী' : 'Previous'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
                className="px-5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                {lang === 'bn' ? 'পরবর্তী ধাপ' : 'Next Step'}
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? 'Uploading & Submitting...' : lang === 'bn' ? 'KYC জমা দিন' : 'Submit KYC Verification'}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
