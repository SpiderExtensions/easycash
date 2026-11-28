import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Branch,
  CalculationMethod,
  CustomerProfile,
  EmployeeRecord,
  FinancialAccount,
  IncomeExpenseRecord,
  Installment,
  KycStatus,
  KycSubmission,
  Loan,
  LoanApplication,
  LoanCategory,
  LoanProduct,
  NotificationItem,
  PaymentProvider,
  PaymentRecord,
  PublicSystemConfig,
  RepaymentFrequency,
  SupportTicket,
  SupportTicketReply,
  UserAccount,
  UserRole,
} from '../types/models';
import {
  allocatePaymentAcrossInstallments,
  calculateLoanSchedule,
  generateUniqueRef,
  getTodayDhakaISO,
  toPaisa,
} from '../utils/finance';
import { clampString, FIELD_LIMITS, sanitizeTxKey } from '../utils/validation';

export const DEFAULT_PUBLIC_CONFIG: Omit<PublicSystemConfig, 'updatedAt'> = {
  organizationNameBn: 'ক্ষুদ্র প্রেরণা',
  organizationNameEn: 'Khudro Prerona',
  officeAddress: 'বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫',
  contactPhone: '+880 1700-000000',
  paymentProviders: {
    bkash: {
      enabled: true,
      number: 'Configure in Payment Settings',
      accountType: 'Personal',
      instructionsBn: 'বিকাশ অ্যাপ থেকে Send Money অপশন ব্যবহার করে আপনার ঋণ আইডি রেফারেন্স হিসেবে দিন এবং TrxID জমা দিন।',
      instructionsEn: 'Use Send Money in bKash App, enter your Loan ID as reference, and submit the TrxID.',
    },
    nagad: {
      enabled: true,
      number: 'Configure in Payment Settings',
      accountType: 'Personal',
      instructionsBn: 'নগদ অ্যাপ থেকে Send Money করে TrxID ও স্ক্রিনশট (ঐচ্ছিক) জমা দিন।',
      instructionsEn: 'Send Money via Nagad App and submit the TrxID and optional screenshot.',
    },
    rocket: {
      enabled: true,
      number: 'Configure in Payment Settings',
      accountType: 'Personal',
      instructionsBn: 'রকেট অ্যাপ থেকে Send Money করে TrxID জমা দিন।',
      instructionsEn: 'Send Money via Rocket App and submit the TrxID.',
    },
  },
  reminderSchedule: {
    oneDayBefore: true,
    onDueDate: true,
    oneHourOverdue: true,
    twentyFourHoursOverdue: true,
  },
};

export const DEFAULT_ACCOUNTS: Array<Omit<FinancialAccount, 'updatedAt'>> = [
  { accountId: 'cash', name: 'Cash in Hand (হাতে নগদ)', type: 'cash', balancePaisa: 0 },
  { accountId: 'bank', name: 'Bank Account (ব্যাংক)', type: 'bank', balancePaisa: 0 },
  { accountId: 'bkash', name: 'bKash Wallet', type: 'bkash', balancePaisa: 0 },
  { accountId: 'nagad', name: 'Nagad Wallet', type: 'nagad', balancePaisa: 0 },
  { accountId: 'rocket', name: 'Rocket Wallet', type: 'rocket', balancePaisa: 0 },
];

export const DEFAULT_PRODUCTS: Array<Omit<LoanProduct, 'updatedAt'>> = [
  {
    id: 'prod_personal',
    nameBn: 'ব্যক্তিগত ক্ষুদ্রঋণ',
    nameEn: 'Personal Micro Loan',
    category: 'personal',
    annualRateBps: 1200,
    calculationMethod: 'flat',
    minAmountPaisa: toPaisa(5000),
    maxAmountPaisa: toPaisa(100000),
    serviceChargePaisa: toPaisa(150),
    active: true,
  },
  {
    id: 'prod_business',
    nameBn: 'ক্ষুদ্র ব্যবসা উন্নয়ন ঋণ',
    nameEn: 'Small Business Growth Loan',
    category: 'business',
    annualRateBps: 1200,
    calculationMethod: 'reducing',
    minAmountPaisa: toPaisa(10000),
    maxAmountPaisa: toPaisa(500000),
    serviceChargePaisa: toPaisa(250),
    active: true,
  },
  {
    id: 'prod_emergency',
    nameBn: 'জরুরি সহায়তা ঋণ',
    nameEn: 'Emergency Assistance Loan',
    category: 'emergency',
    annualRateBps: 1000,
    calculationMethod: 'flat',
    minAmountPaisa: toPaisa(3000),
    maxAmountPaisa: toPaisa(50000),
    serviceChargePaisa: 0,
    active: true,
  },
  {
    id: 'prod_household',
    nameBn: 'গৃহস্থালি ও কৃষি ঋণ',
    nameEn: 'Household & Agro Loan',
    category: 'household',
    annualRateBps: 1200,
    calculationMethod: 'flat',
    minAmountPaisa: toPaisa(5000),
    maxAmountPaisa: toPaisa(150000),
    serviceChargePaisa: toPaisa(100),
    active: true,
  },
];

/**
 * Atomic First Super Admin Ownership Rule:
 * Guarantees the very first verified user becomes the permanent Super Admin via
 * /system_settings/bootstrap lock. All subsequent registrations become 'customer'.
 */
export async function ensureUserAccountAndBootstrap(params: {
  uid: string;
  email: string;
  fullName: string;
  mobile: string;
}): Promise<UserAccount> {
  const userRef = doc(db, 'users', params.uid);
  const roleRef = doc(db, 'roles', params.uid);
  const bootstrapRef = doc(db, 'system_settings', 'bootstrap');

  try {
    const result = await runTransaction(db, async (tx) => {
      const existingUserSnap = await tx.get(userRef);
      if (existingUserSnap.exists()) {
        return existingUserSnap.data() as UserAccount;
      }

      const bootstrapSnap = await tx.get(bootstrapRef);
      const isFirstUser = !bootstrapSnap.exists();
      const assignedRole: UserRole = isFirstUser ? 'super_admin' : 'customer';
      const customerCode = isFirstUser
        ? 'ECW-SADM-0001'
        : `ECW-CUST-${String(Math.floor(100000 + Math.random() * 900000))}`;

      const cleanName = clampString(params.fullName || params.email.split('@')[0] || 'User', FIELD_LIMITS.FULL_NAME_MAX);
      const cleanEmail = clampString(params.email, FIELD_LIMITS.EMAIL_MAX);
      const cleanMobile = clampString(params.mobile || '', FIELD_LIMITS.MOBILE_MAX);

      if (isFirstUser) {
        tx.set(bootstrapRef, {
          superAdminUid: params.uid,
          superAdminEmail: cleanEmail,
          locked: true,
          initializedAt: serverTimestamp(),
        });
      }

      tx.set(roleRef, {
        uid: params.uid,
        role: assignedRole,
        updatedAt: serverTimestamp(),
      });

      const userData: UserAccount = {
        uid: params.uid,
        fullName: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        role: assignedRole,
        status: 'active',
        kycStatus: 'not_started',
        customerCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(userRef, userData);

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.uid,
        actorRole: assignedRole,
        action: isFirstUser ? 'BOOTSTRAP_SUPER_ADMIN' : 'CUSTOMER_REGISTERED',
        targetCollection: 'users',
        targetId: params.uid,
        details: isFirstUser
          ? `First user ${cleanEmail} initialized as permanent Super Admin.`
          : `New customer registered: ${cleanEmail}`,
        createdAt: serverTimestamp(),
      });

      return userData;
    });

    // If Super Admin just initialized, seed default public config, accounts, and products if missing
    if (result.role === 'super_admin') {
      await seedInitialWorkspaceDefaults(params.uid);
    }

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

async function seedInitialWorkspaceDefaults(actorUid: string): Promise<void> {
  try {
    const configRef = doc(db, 'system_settings', 'public_config');
    const configSnap = await getDoc(configRef);
    const batch = writeBatch(db);
    let hasWrites = false;

    if (!configSnap.exists()) {
      batch.set(configRef, { ...DEFAULT_PUBLIC_CONFIG, updatedAt: serverTimestamp() });
      hasWrites = true;
    }

    for (const acc of DEFAULT_ACCOUNTS) {
      const accRef = doc(db, 'financial_accounts', acc.accountId);
      const snap = await getDoc(accRef);
      if (!snap.exists()) {
        batch.set(accRef, { ...acc, updatedAt: serverTimestamp() });
        hasWrites = true;
      }
    }

    for (const prod of DEFAULT_PRODUCTS) {
      const prodRef = doc(db, 'loan_products', prod.id);
      const snap = await getDoc(prodRef);
      if (!snap.exists()) {
        batch.set(prodRef, { ...prod, updatedAt: serverTimestamp() });
        hasWrites = true;
      }
    }

    const branchRef = doc(db, 'branches', 'HQ_DHAKA');
    const branchSnap = await getDoc(branchRef);
    if (!branchSnap.exists()) {
      batch.set(branchRef, {
        branchId: 'HQ_DHAKA',
        branchCode: 'KP-001',
        name: 'প্রধান কার্যালয় (ঢাকা)',
        address: 'বাড়ি ১৪, রোড ৬, ধানমন্ডি, ঢাকা-১২০৫',
        managerUid: actorUid,
        active: true,
        createdAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (err) {
    console.warn('Default workspace seed skipped or partial:', err);
  }
}

export async function getPublicSystemConfig(): Promise<PublicSystemConfig> {
  try {
    const snap = await getDoc(doc(db, 'system_settings', 'public_config'));
    if (snap.exists()) {
      return snap.data() as PublicSystemConfig;
    }
    return DEFAULT_PUBLIC_CONFIG;
  } catch {
    return DEFAULT_PUBLIC_CONFIG;
  }
}

export async function updatePublicSystemConfig(config: Omit<PublicSystemConfig, 'updatedAt'>, actorUid: string, actorRole: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'system_settings', 'public_config'), {
      ...config,
      updatedAt: serverTimestamp(),
    });
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid,
      actorRole,
      action: 'UPDATE_SYSTEM_CONFIG',
      targetCollection: 'system_settings',
      targetId: 'public_config',
      details: 'Updated organization, payment provider, or reminder schedule settings.',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'system_settings/public_config');
  }
}

export async function getLoanProducts(): Promise<LoanProduct[]> {
  try {
    const snap = await getDocs(collection(db, 'loan_products'));
    if (snap.empty) {
      return DEFAULT_PRODUCTS as LoanProduct[];
    }
    return snap.docs.map((d) => d.data() as LoanProduct);
  } catch {
    return DEFAULT_PRODUCTS as LoanProduct[];
  }
}

export async function saveLoanProduct(product: Omit<LoanProduct, 'updatedAt'>, actorUid: string, actorRole: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'loan_products', product.id), { ...product, updatedAt: serverTimestamp() });
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid,
      actorRole,
      action: 'SAVE_LOAN_PRODUCT',
      targetCollection: 'loan_products',
      targetId: product.id,
      details: `Saved loan product ${product.nameEn} (${product.annualRateBps / 100}% ${product.calculationMethod})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `loan_products/${product.id}`);
  }
}

// --- KYC Workflow ---
export async function submitKycApplication(params: {
  uid: string;
  customerCode: string;
  profile: Omit<CustomerProfile, 'uid' | 'customerCode' | 'updatedAt'>;
  nidFrontUrl: string;
  nidBackUrl: string;
  faceVideoUrl: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, 'customer_profiles', params.uid);
    const kycRef = doc(db, 'kyc_submissions', params.uid);
    const userRef = doc(db, 'users', params.uid);

    batch.set(profileRef, {
      ...params.profile,
      uid: params.uid,
      customerCode: params.customerCode,
      fullLegalName: clampString(params.profile.fullLegalName, FIELD_LIMITS.FULL_NAME_MAX),
      mobile: clampString(params.profile.mobile, FIELD_LIMITS.MOBILE_MAX),
      nidNumber: clampString(params.profile.nidNumber, FIELD_LIMITS.NID_MAX),
      presentAddress: clampString(params.profile.presentAddress, FIELD_LIMITS.ADDRESS_MAX),
      permanentAddress: clampString(params.profile.permanentAddress, FIELD_LIMITS.ADDRESS_MAX),
      updatedAt: serverTimestamp(),
    });

    const existingKyc = await getDoc(kycRef);
    if (existingKyc.exists()) {
      batch.update(kycRef, {
        customerName: clampString(params.profile.fullLegalName, FIELD_LIMITS.FULL_NAME_MAX),
        nidNumber: clampString(params.profile.nidNumber, FIELD_LIMITS.NID_MAX),
        nidFrontUrl: params.nidFrontUrl,
        nidBackUrl: params.nidBackUrl,
        faceVideoUrl: params.faceVideoUrl,
        status: 'pending',
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(kycRef, {
        uid: params.uid,
        customerName: clampString(params.profile.fullLegalName, FIELD_LIMITS.FULL_NAME_MAX),
        nidNumber: clampString(params.profile.nidNumber, FIELD_LIMITS.NID_MAX),
        nidFrontUrl: params.nidFrontUrl,
        nidBackUrl: params.nidBackUrl,
        faceVideoUrl: params.faceVideoUrl,
        status: 'pending',
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(userRef, {
      fullName: clampString(params.profile.fullLegalName, FIELD_LIMITS.FULL_NAME_MAX),
      mobile: clampString(params.profile.mobile, FIELD_LIMITS.MOBILE_MAX),
      kycStatus: 'pending',
      updatedAt: serverTimestamp(),
    });

    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.uid,
      actorRole: 'customer',
      action: 'SUBMIT_KYC',
      targetCollection: 'kyc_submissions',
      targetId: params.uid,
      details: `KYC submitted for NID ${params.profile.nidNumber}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `kyc_submissions/${params.uid}`);
  }
}

export async function reviewKycSubmission(params: {
  customerUid: string;
  decision: Extract<KycStatus, 'under_review' | 'approved' | 'rejected' | 'resubmission_required'>;
  rejectionReason?: string;
  internalNotes?: string;
  reviewerUid: string;
  reviewerRole: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'kyc_submissions', params.customerUid), {
      status: params.decision,
      rejectionReason: clampString(params.rejectionReason ?? '', FIELD_LIMITS.REJECTION_MAX),
      internalNotes: clampString(params.internalNotes ?? '', FIELD_LIMITS.NOTES_MAX),
      reviewedBy: params.reviewerUid,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', params.customerUid), {
      kycStatus: params.decision,
      updatedAt: serverTimestamp(),
    });

    const notifId = generateUniqueRef('NTF');
    const titleMap: Record<string, string> = {
      approved: 'KYC যাচাইকরণ অনুমোদিত / KYC Approved',
      rejected: 'KYC বাতিল হয়েছে / KYC Rejected',
      resubmission_required: 'KYC পুনরায় জমা দিন / KYC Correction Needed',
      under_review: 'KYC পর্যালোচনাধীন / KYC Under Review',
    };
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: params.customerUid,
      title: titleMap[params.decision] || 'KYC Update',
      body: params.rejectionReason
        ? `Reason: ${params.rejectionReason}`
        : `Your KYC verification status is now: ${params.decision}.`,
      category: 'kyc',
      read: false,
      createdAt: serverTimestamp(),
    });

    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.reviewerUid,
      actorRole: params.reviewerRole,
      action: `KYC_${params.decision.toUpperCase()}`,
      targetCollection: 'kyc_submissions',
      targetId: params.customerUid,
      details: `Reviewed KYC as ${params.decision}${params.rejectionReason ? `: ${params.rejectionReason}` : ''}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `kyc_submissions/${params.customerUid}`);
  }
}

// --- Loan Applications, Approval & Disbursement ---
export async function submitLoanApplication(params: {
  customerUid: string;
  customerName: string;
  category: LoanCategory;
  purpose: string;
  requestedAmountPaisa: number;
  annualRateBps: number;
  calculationMethod: CalculationMethod;
  frequency: RepaymentFrequency;
  durationCount: number;
  preferredFirstDate: string;
  monthlyIncomePaisa: number;
  monthlyExpensesPaisa: number;
  existingLoanDetails: string;
  employmentOrBusinessInfo: string;
  guarantorName: string;
  guarantorMobile: string;
  guarantorNid: string;
  guarantorRelationship: string;
  guarantorAddress: string;
  guarantorOccupation: string;
  guarantorIncomePaisa: number;
  guarantorConsent: boolean;
  documentUrls: Record<string, string>;
}): Promise<string> {
  const applicationId = generateUniqueRef('ECW-LOAN');
  try {
    const batch = writeBatch(db);
    const appData: LoanApplication = {
      applicationId,
      customerUid: params.customerUid,
      customerName: clampString(params.customerName, FIELD_LIMITS.FULL_NAME_MAX),
      category: params.category,
      purpose: clampString(params.purpose, FIELD_LIMITS.PURPOSE_MAX),
      requestedAmountPaisa: Math.round(params.requestedAmountPaisa),
      annualRateBps: Math.round(params.annualRateBps),
      calculationMethod: params.calculationMethod,
      frequency: params.frequency,
      durationCount: Math.round(params.durationCount),
      preferredFirstDate: params.preferredFirstDate,
      monthlyIncomePaisa: Math.round(params.monthlyIncomePaisa),
      monthlyExpensesPaisa: Math.round(params.monthlyExpensesPaisa),
      existingLoanDetails: clampString(params.existingLoanDetails, 400),
      employmentOrBusinessInfo: clampString(params.employmentOrBusinessInfo, 400),
      guarantorName: clampString(params.guarantorName, FIELD_LIMITS.FULL_NAME_MAX),
      guarantorMobile: clampString(params.guarantorMobile, FIELD_LIMITS.MOBILE_MAX),
      guarantorNid: clampString(params.guarantorNid, FIELD_LIMITS.NID_MAX),
      guarantorRelationship: clampString(params.guarantorRelationship, 60),
      guarantorAddress: clampString(params.guarantorAddress, FIELD_LIMITS.ADDRESS_MAX),
      guarantorOccupation: clampString(params.guarantorOccupation, 100),
      guarantorIncomePaisa: Math.round(params.guarantorIncomePaisa),
      guarantorConsent: Boolean(params.guarantorConsent),
      documentUrls: params.documentUrls,
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'loan_applications', applicationId), appData);

    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.customerUid,
      actorRole: 'customer',
      action: 'SUBMIT_LOAN_APPLICATION',
      targetCollection: 'loan_applications',
      targetId: applicationId,
      details: `Submitted loan application ${applicationId} for ${params.requestedAmountPaisa} paisa`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return applicationId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `loan_applications/${applicationId}`);
  }
}

export async function reviewLoanApplication(params: {
  applicationId: string;
  customerUid: string;
  decision: 'under_review' | 'documents_required' | 'approved' | 'rejected';
  approvedAmountPaisa?: number;
  annualRateBps?: number;
  calculationMethod?: CalculationMethod;
  adminNotes?: string;
  rejectionReason?: string;
  reviewerUid: string;
  reviewerRole: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      status: params.decision,
      adminNotes: clampString(params.adminNotes ?? '', FIELD_LIMITS.NOTES_MAX),
      rejectionReason: clampString(params.rejectionReason ?? '', FIELD_LIMITS.REJECTION_MAX),
      updatedAt: serverTimestamp(),
    };
    if (params.approvedAmountPaisa && params.approvedAmountPaisa > 0) {
      updatePayload.approvedAmountPaisa = Math.round(params.approvedAmountPaisa);
    }
    if (typeof params.annualRateBps === 'number') {
      updatePayload.annualRateBps = Math.round(params.annualRateBps);
    }
    if (params.calculationMethod) {
      updatePayload.calculationMethod = params.calculationMethod;
    }

    batch.update(doc(db, 'loan_applications', params.applicationId), updatePayload);

    const notifId = generateUniqueRef('NTF');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: params.customerUid,
      title: `Loan Application ${params.applicationId}: ${params.decision.replace(/_/g, ' ')}`,
      body: params.rejectionReason
        ? `Note: ${params.rejectionReason}`
        : `Your loan application status has been updated to ${params.decision}.`,
      category: 'loan',
      read: false,
      createdAt: serverTimestamp(),
    });

    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.reviewerUid,
      actorRole: params.reviewerRole,
      action: `LOAN_APP_${params.decision.toUpperCase()}`,
      targetCollection: 'loan_applications',
      targetId: params.applicationId,
      details: `Updated application ${params.applicationId} to ${params.decision}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loan_applications/${params.applicationId}`);
  }
}

export async function acceptModifiedLoanTerms(applicationId: string, customerUid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'loan_applications', applicationId), {
      customerConsentForModifiedAmount: true,
      status: 'disbursement_pending',
      updatedAt: serverTimestamp(),
    });
    const logId = generateUniqueRef('LOG');
    await setDoc(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: customerUid,
      actorRole: 'customer',
      action: 'ACCEPT_MODIFIED_LOAN_AMOUNT',
      targetCollection: 'loan_applications',
      targetId: applicationId,
      details: `Customer accepted modified loan terms for ${applicationId}`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `loan_applications/${applicationId}`);
  }
}

export async function disburseLoanAtomic(params: {
  applicationId: string;
  disbursementMethod: 'cash' | 'bank_transfer' | 'mobile_wallet';
  sourceAccountId: 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket';
  assignedOfficerUid?: string;
  serviceChargePaisa?: number;
  actorUid: string;
  actorRole: string;
}): Promise<string> {
  const loanId = generateUniqueRef('ECW-LN');
  try {
    await runTransaction(db, async (tx) => {
      const appRef = doc(db, 'loan_applications', params.applicationId);
      const appSnap = await tx.get(appRef);
      if (!appSnap.exists()) throw new Error('Application not found');
      const app = appSnap.data() as LoanApplication;
      if (app.status === 'disbursed') throw new Error('Loan already disbursed');

      const principalPaisa = app.approvedAmountPaisa || app.requestedAmountPaisa;
      const serviceChargePaisa = Math.max(0, Math.round(params.serviceChargePaisa ?? 0));
      const calc = calculateLoanSchedule({
        principalPaisa,
        annualRateBps: app.annualRateBps || 1200,
        method: app.calculationMethod || 'flat',
        durationCount: app.durationCount,
        frequency: app.frequency,
        firstPaymentDateISO: app.preferredFirstDate || getTodayDhakaISO(),
        serviceChargePaisa,
      });

      const accountRef = doc(db, 'financial_accounts', params.sourceAccountId);
      const accountSnap = await tx.get(accountRef);
      const currentBalance = accountSnap.exists() ? (accountSnap.data() as FinancialAccount).balancePaisa : 0;

      // Create activated Loan
      const loanData: Loan = {
        loanId,
        applicationId: app.applicationId,
        customerUid: app.customerUid,
        customerName: app.customerName,
        category: app.category,
        principalPaisa: calc.principalPaisa,
        interestPaisa: calc.interestPaisa,
        serviceChargePaisa: calc.serviceChargePaisa,
        totalRepaymentPaisa: calc.totalRepaymentPaisa,
        paidPrincipalPaisa: 0,
        paidInterestPaisa: 0,
        paidTotalPaisa: 0,
        remainingPaisa: calc.totalRepaymentPaisa,
        installmentCount: calc.installmentCount,
        completedInstallments: 0,
        frequency: app.frequency,
        annualRateBps: app.annualRateBps || 1200,
        calculationMethod: app.calculationMethod || 'flat',
        disbursementMethod: params.disbursementMethod,
        disbursedByUid: params.actorUid,
        assignedOfficerUid: params.assignedOfficerUid || '',
        branchId: app.branchId || 'HQ_DHAKA',
        status: 'active',
        disbursedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(doc(db, 'loans', loanId), loanData);

      // Generate Installment Schedule atomically
      for (const item of calc.schedule) {
        const instId = `${loanId}_INST_${String(item.installmentNumber).padStart(3, '0')}`;
        const instData: Installment = {
          id: instId,
          loanId,
          customerUid: app.customerUid,
          installmentNumber: item.installmentNumber,
          dueDate: item.dueDate,
          duePaisa: item.duePaisa,
          principalPortionPaisa: item.principalPortionPaisa,
          interestPortionPaisa: item.interestPortionPaisa,
          paidPaisa: 0,
          remainingPaisa: item.duePaisa,
          status: 'upcoming',
          updatedAt: serverTimestamp(),
        };
        tx.set(doc(db, 'installments', instId), instData);
      }

      // Mark application disbursed
      tx.update(appRef, {
        status: 'disbursed',
        updatedAt: serverTimestamp(),
      });

      // Update cash/bank account balance (Asset swap: cash/bank -> loan portfolio receivable, NOT operating expense)
      tx.set(
        accountRef,
        {
          accountId: params.sourceAccountId,
          name: accountSnap.exists() ? (accountSnap.data() as FinancialAccount).name : params.sourceAccountId,
          type: params.sourceAccountId,
          balancePaisa: currentBalance - principalPaisa,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Double-entry ledger record
      const entryId = generateUniqueRef('LDG');
      tx.set(doc(db, 'ledger_entries', entryId), {
        entryId,
        referenceId: loanId,
        entryType: 'disbursement',
        debitAccount: 'loan_portfolio_receivable',
        creditAccount: params.sourceAccountId,
        amountPaisa: principalPaisa,
        description: `Loan disbursement ${loanId} to ${app.customerName} (${params.disbursementMethod})`,
        branchId: app.branchId || 'HQ_DHAKA',
        createdByUid: params.actorUid,
        createdAt: serverTimestamp(),
      });

      const notifId = generateUniqueRef('NTF');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: app.customerUid,
        title: `ঋণ বিতরণ সম্পন্ন / Loan Disbursed (${loanId})`,
        body: `Your loan ${loanId} has been disbursed. Installment schedule is now active.`,
        category: 'loan',
        read: false,
        createdAt: serverTimestamp(),
      });

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        action: 'DISBURSE_LOAN',
        targetCollection: 'loans',
        targetId: loanId,
        details: `Disbursed ${principalPaisa} paisa for application ${app.applicationId}`,
        createdAt: serverTimestamp(),
      });
    });

    return loanId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `loans/${loanId}`);
  }
}

// --- Payments & Atomic Verification / Cash Collection ---
export async function submitCustomerPaymentAtomic(params: {
  loanId: string;
  installmentId?: string;
  installmentNumber?: number;
  customerUid: string;
  customerName: string;
  provider: Extract<PaymentProvider, 'bkash' | 'nagad' | 'rocket'>;
  amountPaisa: number;
  transactionId: string;
  paymentDate: string;
  screenshotUrl?: string;
}): Promise<string> {
  const paymentRefId = generateUniqueRef('ECW-PAY');
  const txKey = sanitizeTxKey(params.provider, params.transactionId);

  try {
    await runTransaction(db, async (tx) => {
      const lockRef = doc(db, 'payment_tx_locks', txKey);
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists()) {
        throw new Error('DUPLICATE_TX_ID');
      }

      tx.set(lockRef, {
        txKey,
        paymentRefId,
        customerUid: params.customerUid,
        createdAt: serverTimestamp(),
      });

      const paymentData: PaymentRecord = {
        paymentRefId,
        loanId: params.loanId,
        ...(params.installmentId ? { installmentId: params.installmentId } : {}),
        ...(params.installmentNumber ? { installmentNumber: params.installmentNumber } : {}),
        customerUid: params.customerUid,
        customerName: clampString(params.customerName, FIELD_LIMITS.FULL_NAME_MAX),
        provider: params.provider,
        amountPaisa: Math.round(params.amountPaisa),
        transactionId: clampString(params.transactionId, FIELD_LIMITS.TX_ID_MAX),
        paymentDate: params.paymentDate,
        ...(params.screenshotUrl ? { screenshotUrl: params.screenshotUrl } : {}),
        status: 'pending_verification',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(doc(db, 'payments', paymentRefId), paymentData);

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.customerUid,
        actorRole: 'customer',
        action: 'SUBMIT_MANUAL_PAYMENT',
        targetCollection: 'payments',
        targetId: paymentRefId,
        details: `Submitted ${params.provider} payment ${params.transactionId} for ${params.amountPaisa} paisa`,
        createdAt: serverTimestamp(),
      });
    });

    return paymentRefId;
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE_TX_ID') {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `payments/${paymentRefId}`);
  }
}

export async function verifyPaymentAtomic(params: {
  paymentRefId: string;
  decision: 'verified' | 'rejected' | 'correction_requested';
  rejectionReason?: string;
  actorUid: string;
  actorRole: string;
}): Promise<void> {
  try {
    // Query loan installments outside tx first, then verify inside tx
    const paySnap = await getDoc(doc(db, 'payments', params.paymentRefId));
    if (!paySnap.exists()) throw new Error('Payment not found');
    const payment = paySnap.data() as PaymentRecord;
    if (payment.status === 'verified') throw new Error('Payment already verified');

    const instQuery = query(
      collection(db, 'installments'),
      where('loanId', '==', payment.loanId),
      orderBy('installmentNumber', 'asc')
    );
    const instSnaps = await getDocs(instQuery);
    const instDocs = instSnaps.docs.map((d) => d.data() as Installment);

    await runTransaction(db, async (tx) => {
      const payRef = doc(db, 'payments', params.paymentRefId);
      const currentPay = (await tx.get(payRef)).data() as PaymentRecord;
      if (currentPay.status === 'verified') throw new Error('Payment already verified');

      if (params.decision !== 'verified') {
        tx.update(payRef, {
          status: params.decision,
          rejectionReason: clampString(params.rejectionReason || '', 400),
          verifiedByUid: params.actorUid,
          updatedAt: serverTimestamp(),
        });

        const notifId = generateUniqueRef('NTF');
        tx.set(doc(db, 'notifications', notifId), {
          id: notifId,
          recipientUid: currentPay.customerUid,
          title: `Payment ${params.decision === 'rejected' ? 'Rejected' : 'Correction Requested'}`,
          body: params.rejectionReason || `Payment ${currentPay.paymentRefId} requires review.`,
          category: 'payment',
          read: false,
          createdAt: serverTimestamp(),
        });

        const logId = generateUniqueRef('LOG');
        tx.set(doc(db, 'audit_logs', logId), {
          logId,
          actorUid: params.actorUid,
          actorRole: params.actorRole,
          action: `PAYMENT_${params.decision.toUpperCase()}`,
          targetCollection: 'payments',
          targetId: currentPay.paymentRefId,
          details: `Marked payment ${currentPay.paymentRefId} as ${params.decision}`,
          createdAt: serverTimestamp(),
        });
        return;
      }

      const loanRef = doc(db, 'loans', currentPay.loanId);
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists()) throw new Error('Loan not found');
      const loan = loanSnap.data() as Loan;

      const freshInsts: Installment[] = [];
      for (const inst of instDocs) {
        const snap = await tx.get(doc(db, 'installments', inst.id));
        if (snap.exists()) freshInsts.push(snap.data() as Installment);
      }

      const accountId = currentPay.provider === 'cash' ? 'cash' : currentPay.provider === 'bank_transfer' ? 'bank' : currentPay.provider;
      const accRef = doc(db, 'financial_accounts', accountId);
      const accSnap = await tx.get(accRef);
      const accBal = accSnap.exists() ? (accSnap.data() as FinancialAccount).balancePaisa : 0;

      const allocation = allocatePaymentAcrossInstallments(currentPay.amountPaisa, freshInsts);
      let completedDelta = 0;

      for (const alloc of allocation.allocations) {
        if (alloc.newStatus === 'paid') completedDelta += 1;
        tx.update(doc(db, 'installments', alloc.id), {
          paidPaisa: alloc.newPaidPaisa,
          remainingPaisa: alloc.newRemainingPaisa,
          status: alloc.newStatus,
          paymentMethod: currentPay.provider,
          paidAt: currentPay.paymentDate,
          updatedAt: serverTimestamp(),
        });
      }

      const newPaidTotal = loan.paidTotalPaisa + currentPay.amountPaisa;
      const newRemaining = Math.max(0, loan.totalRepaymentPaisa - newPaidTotal);
      const receiptNumber = generateUniqueRef('RCPT');

      tx.update(loanRef, {
        paidPrincipalPaisa: loan.paidPrincipalPaisa + allocation.totalPrincipalAppliedPaisa,
        paidInterestPaisa: loan.paidInterestPaisa + allocation.totalInterestAppliedPaisa,
        paidTotalPaisa: newPaidTotal,
        remainingPaisa: newRemaining,
        completedInstallments: loan.completedInstallments + completedDelta,
        status: newRemaining === 0 ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      });

      tx.update(payRef, {
        status: 'verified',
        verifiedByUid: params.actorUid,
        receiptNumber,
        updatedAt: serverTimestamp(),
      });

      tx.set(
        accRef,
        {
          accountId,
          name: accSnap.exists() ? (accSnap.data() as FinancialAccount).name : accountId,
          type: accountId,
          balancePaisa: accBal + currentPay.amountPaisa,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Separate Principal Recovery and Interest Income in double-entry ledger
      if (allocation.totalPrincipalAppliedPaisa > 0) {
        const entryIdP = generateUniqueRef('LDG');
        tx.set(doc(db, 'ledger_entries', entryIdP), {
          entryId: entryIdP,
          referenceId: receiptNumber,
          entryType: 'principal_recovery',
          debitAccount: accountId,
          creditAccount: 'loan_portfolio_receivable',
          amountPaisa: allocation.totalPrincipalAppliedPaisa,
          description: `Principal recovery for ${loan.loanId} via ${currentPay.provider}`,
          branchId: loan.branchId || 'HQ_DHAKA',
          createdByUid: params.actorUid,
          createdAt: serverTimestamp(),
        });
      }

      if (allocation.totalInterestAppliedPaisa > 0) {
        const entryIdI = generateUniqueRef('LDG');
        tx.set(doc(db, 'ledger_entries', entryIdI), {
          entryId: entryIdI,
          referenceId: receiptNumber,
          entryType: 'interest_income',
          debitAccount: accountId,
          creditAccount: 'interest_income_revenue',
          amountPaisa: allocation.totalInterestAppliedPaisa,
          description: `Interest income for ${loan.loanId} via ${currentPay.provider}`,
          branchId: loan.branchId || 'HQ_DHAKA',
          createdByUid: params.actorUid,
          createdAt: serverTimestamp(),
        });
      }

      const notifId = generateUniqueRef('NTF');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: currentPay.customerUid,
        title: `পেমেন্ট নিশ্চিত হয়েছে / Payment Verified (${receiptNumber})`,
        body: `Your payment of ${currentPay.amountPaisa / 100} BDT for loan ${loan.loanId} has been verified.`,
        category: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        action: 'VERIFY_PAYMENT',
        targetCollection: 'payments',
        targetId: currentPay.paymentRefId,
        details: `Verified payment ${currentPay.paymentRefId} (${receiptNumber}) for ${currentPay.amountPaisa} paisa`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${params.paymentRefId}`);
  }
}

export async function collectCashPaymentAtomic(params: {
  loanId: string;
  customerUid: string;
  customerName: string;
  amountPaisa: number;
  collectorUid: string;
  collectorRole: string;
}): Promise<PaymentRecord> {
  const paymentRefId = generateUniqueRef('ECW-CASH');
  const receiptNumber = generateUniqueRef('RCPT');
  const paymentDate = getTodayDhakaISO();
  const txKey = sanitizeTxKey('cash', paymentRefId);

  try {
    const instQuery = query(
      collection(db, 'installments'),
      where('loanId', '==', params.loanId),
      orderBy('installmentNumber', 'asc')
    );
    const instSnaps = await getDocs(instQuery);
    const instDocs = instSnaps.docs.map((d) => d.data() as Installment);

    let createdRecord!: PaymentRecord;

    await runTransaction(db, async (tx) => {
      const loanRef = doc(db, 'loans', params.loanId);
      const loanSnap = await tx.get(loanRef);
      if (!loanSnap.exists()) throw new Error('Loan not found');
      const loan = loanSnap.data() as Loan;

      const freshInsts: Installment[] = [];
      for (const inst of instDocs) {
        const snap = await tx.get(doc(db, 'installments', inst.id));
        if (snap.exists()) freshInsts.push(snap.data() as Installment);
      }

      const accRef = doc(db, 'financial_accounts', 'cash');
      const accSnap = await tx.get(accRef);
      const accBal = accSnap.exists() ? (accSnap.data() as FinancialAccount).balancePaisa : 0;

      const allocation = allocatePaymentAcrossInstallments(params.amountPaisa, freshInsts);
      let completedDelta = 0;
      for (const alloc of allocation.allocations) {
        if (alloc.newStatus === 'paid') completedDelta += 1;
        tx.update(doc(db, 'installments', alloc.id), {
          paidPaisa: alloc.newPaidPaisa,
          remainingPaisa: alloc.newRemainingPaisa,
          status: alloc.newStatus,
          paymentMethod: 'cash',
          paidAt: paymentDate,
          updatedAt: serverTimestamp(),
        });
      }

      const newPaidTotal = loan.paidTotalPaisa + params.amountPaisa;
      const newRemaining = Math.max(0, loan.totalRepaymentPaisa - newPaidTotal);

      tx.update(loanRef, {
        paidPrincipalPaisa: loan.paidPrincipalPaisa + allocation.totalPrincipalAppliedPaisa,
        paidInterestPaisa: loan.paidInterestPaisa + allocation.totalInterestAppliedPaisa,
        paidTotalPaisa: newPaidTotal,
        remainingPaisa: newRemaining,
        completedInstallments: loan.completedInstallments + completedDelta,
        status: newRemaining === 0 ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'payment_tx_locks', txKey), {
        txKey,
        paymentRefId,
        customerUid: params.customerUid,
        createdAt: serverTimestamp(),
      });

      createdRecord = {
        paymentRefId,
        loanId: params.loanId,
        customerUid: params.customerUid,
        customerName: clampString(params.customerName, FIELD_LIMITS.FULL_NAME_MAX),
        provider: 'cash',
        amountPaisa: Math.round(params.amountPaisa),
        transactionId: paymentRefId,
        paymentDate,
        status: 'verified',
        collectedByUid: params.collectorUid,
        verifiedByUid: params.collectorUid,
        receiptNumber,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      tx.set(doc(db, 'payments', paymentRefId), createdRecord);

      tx.set(
        accRef,
        {
          accountId: 'cash',
          name: accSnap.exists() ? (accSnap.data() as FinancialAccount).name : 'Cash in Hand',
          type: 'cash',
          balancePaisa: accBal + params.amountPaisa,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (allocation.totalPrincipalAppliedPaisa > 0) {
        const entryIdP = generateUniqueRef('LDG');
        tx.set(doc(db, 'ledger_entries', entryIdP), {
          entryId: entryIdP,
          referenceId: receiptNumber,
          entryType: 'principal_recovery',
          debitAccount: 'cash',
          creditAccount: 'loan_portfolio_receivable',
          amountPaisa: allocation.totalPrincipalAppliedPaisa,
          description: `Cash principal collection for ${loan.loanId}`,
          branchId: loan.branchId || 'HQ_DHAKA',
          createdByUid: params.collectorUid,
          createdAt: serverTimestamp(),
        });
      }

      if (allocation.totalInterestAppliedPaisa > 0) {
        const entryIdI = generateUniqueRef('LDG');
        tx.set(doc(db, 'ledger_entries', entryIdI), {
          entryId: entryIdI,
          referenceId: receiptNumber,
          entryType: 'interest_income',
          debitAccount: 'cash',
          creditAccount: 'interest_income_revenue',
          amountPaisa: allocation.totalInterestAppliedPaisa,
          description: `Cash interest collection for ${loan.loanId}`,
          branchId: loan.branchId || 'HQ_DHAKA',
          createdByUid: params.collectorUid,
          createdAt: serverTimestamp(),
        });
      }

      const notifId = generateUniqueRef('NTF');
      tx.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: params.customerUid,
        title: `নগদ কিস্তি রসিদ / Cash Receipt (${receiptNumber})`,
        body: `Cash payment of ${params.amountPaisa / 100} BDT collected for loan ${loan.loanId}.`,
        category: 'payment',
        read: false,
        createdAt: serverTimestamp(),
      });

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.collectorUid,
        actorRole: params.collectorRole,
        action: 'CASH_COLLECTION',
        targetCollection: 'payments',
        targetId: paymentRefId,
        details: `Collected ${params.amountPaisa} paisa in cash (${receiptNumber})`,
        createdAt: serverTimestamp(),
      });
    });

    return createdRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${paymentRefId}`);
  }
}

export async function rescheduleInstallment(params: {
  installmentId: string;
  newDueDate: string;
  reason: string;
  actorUid: string;
  actorRole: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'installments', params.installmentId), {
      dueDate: params.newDueDate,
      status: 'rescheduled',
      rescheduleReason: clampString(params.reason, 300),
      updatedAt: serverTimestamp(),
    });
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: 'RESCHEDULE_INSTALLMENT',
      targetCollection: 'installments',
      targetId: params.installmentId,
      details: `Rescheduled ${params.installmentId} to ${params.newDueDate}: ${params.reason}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `installments/${params.installmentId}`);
  }
}

// --- Income & Expense + Ledger ---
export async function recordIncomeOrExpenseAtomic(params: {
  kind: 'income' | 'expense';
  category: string;
  accountId: 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket';
  amountPaisa: number;
  description: string;
  dateISO: string;
  branchId?: string;
  actorUid: string;
  actorRole: string;
}): Promise<void> {
  const recordId = generateUniqueRef(params.kind === 'income' ? 'INC' : 'EXP');
  const colName = params.kind === 'income' ? 'income_records' : 'expense_records';

  try {
    await runTransaction(db, async (tx) => {
      const accRef = doc(db, 'financial_accounts', params.accountId);
      const accSnap = await tx.get(accRef);
      const accBal = accSnap.exists() ? (accSnap.data() as FinancialAccount).balancePaisa : 0;
      const newBal = params.kind === 'income' ? accBal + params.amountPaisa : accBal - params.amountPaisa;

      const recData: IncomeExpenseRecord = {
        recordId,
        kind: params.kind,
        category: clampString(params.category, 80),
        accountId: params.accountId,
        amountPaisa: Math.round(params.amountPaisa),
        description: clampString(params.description, 300),
        branchId: params.branchId || 'HQ_DHAKA',
        recordedByUid: params.actorUid,
        dateISO: params.dateISO,
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, colName, recordId), recData);

      tx.set(
        accRef,
        {
          accountId: params.accountId,
          name: accSnap.exists() ? (accSnap.data() as FinancialAccount).name : params.accountId,
          type: params.accountId,
          balancePaisa: newBal,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      const entryId = generateUniqueRef('LDG');
      tx.set(doc(db, 'ledger_entries', entryId), {
        entryId,
        referenceId: recordId,
        entryType: params.kind === 'income' ? 'other_income' : 'operating_expense',
        debitAccount: params.kind === 'income' ? params.accountId : params.category,
        creditAccount: params.kind === 'income' ? params.category : params.accountId,
        amountPaisa: Math.round(params.amountPaisa),
        description: clampString(params.description, 300),
        branchId: params.branchId || 'HQ_DHAKA',
        createdByUid: params.actorUid,
        createdAt: serverTimestamp(),
      });

      const logId = generateUniqueRef('LOG');
      tx.set(doc(db, 'audit_logs', logId), {
        logId,
        actorUid: params.actorUid,
        actorRole: params.actorRole,
        action: params.kind === 'income' ? 'RECORD_INCOME' : 'RECORD_EXPENSE',
        targetCollection: colName,
        targetId: recordId,
        details: `Recorded ${params.kind} (${params.category}): ${params.amountPaisa} paisa`,
        createdAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${colName}/${recordId}`);
  }
}

// --- Role Management, Branches & Employees (Super Admin) ---
export async function updateUserRoleBySuperAdmin(params: {
  targetUid: string;
  newRole: Exclude<UserRole, 'super_admin'>;
  branchId?: string;
  actorUid: string;
}): Promise<void> {
  if (params.targetUid === params.actorUid) {
    throw new Error('Cannot demote permanent Super Admin');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.targetUid), {
      role: params.newRole,
      ...(params.branchId ? { branchId: params.branchId } : {}),
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'roles', params.targetUid),
      {
        uid: params.targetUid,
        role: params.newRole,
        ...(params.branchId ? { branchId: params.branchId } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid: params.actorUid,
      actorRole: 'super_admin',
      action: 'CHANGE_USER_ROLE',
      targetCollection: 'users',
      targetId: params.targetUid,
      details: `Super Admin changed role of ${params.targetUid} to ${params.newRole}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${params.targetUid}`);
  }
}

export async function createBranch(branch: Omit<Branch, 'createdAt'>, actorUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'branches', branch.branchId), { ...branch, createdAt: serverTimestamp() });
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid,
      actorRole: 'super_admin',
      action: 'CREATE_BRANCH',
      targetCollection: 'branches',
      targetId: branch.branchId,
      details: `Created branch ${branch.name} (${branch.branchCode})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `branches/${branch.branchId}`);
  }
}

export async function saveEmployee(employee: Omit<EmployeeRecord, 'createdAt'>, actorUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'employees', employee.employeeId), { ...employee, createdAt: serverTimestamp() });
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid,
      actorRole: 'super_admin',
      action: 'SAVE_EMPLOYEE',
      targetCollection: 'employees',
      targetId: employee.employeeId,
      details: `Saved employee ${employee.name} (${employee.role})`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `employees/${employee.employeeId}`);
  }
}

// --- Support Tickets & Notifications ---
export async function createSupportTicket(params: {
  customerUid: string;
  customerName: string;
  category: SupportTicket['category'];
  subject: string;
  message: string;
}): Promise<string> {
  const ticketId = generateUniqueRef('TKT');
  try {
    await setDoc(doc(db, 'support_tickets', ticketId), {
      ticketId,
      customerUid: params.customerUid,
      customerName: clampString(params.customerName, FIELD_LIMITS.FULL_NAME_MAX),
      category: params.category,
      subject: clampString(params.subject, FIELD_LIMITS.SUBJECT_MAX),
      message: clampString(params.message, FIELD_LIMITS.MESSAGE_MAX),
      status: 'open',
      replies: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ticketId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `support_tickets/${ticketId}`);
  }
}

export async function updateSupportTicket(params: {
  ticketId: string;
  status?: SupportTicket['status'];
  internalNotes?: string;
  reply?: SupportTicketReply;
  existingReplies: SupportTicketReply[];
}): Promise<void> {
  try {
    const nextReplies = params.reply ? [...params.existingReplies, params.reply] : params.existingReplies;
    const payload: Record<string, unknown> = {
      replies: nextReplies,
      updatedAt: serverTimestamp(),
    };
    if (params.status) payload.status = params.status;
    if (typeof params.internalNotes === 'string') {
      payload.internalNotes = clampString(params.internalNotes, FIELD_LIMITS.NOTES_MAX);
    }
    await updateDoc(doc(db, 'support_tickets', params.ticketId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `support_tickets/${params.ticketId}`);
  }
}

export async function markNotificationRead(notificationId: string, read = true, snoozedUntil?: string): Promise<void> {
  try {
    const payload: Record<string, unknown> = { read };
    if (snoozedUntil) payload.snoozedUntil = snoozedUntil;
    await updateDoc(doc(db, 'notifications', notificationId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function sendDueRemindersBatch(
  installments: Installment[],
  actorUid: string,
  actorRole: string
): Promise<number> {
  const today = getTodayDhakaISO();
  const targets = installments.filter((i) => i.status !== 'paid' && i.status !== 'waived' && i.dueDate <= today);
  if (targets.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const inst of targets.slice(0, 50)) {
      const notifId = generateUniqueRef('REM');
      const isOverdue = inst.dueDate < today;
      const item: NotificationItem = {
        id: notifId,
        recipientUid: inst.customerUid,
        title: isOverdue
          ? `বকেয়া কিস্তির সতর্কতা / Overdue Installment #${inst.installmentNumber}`
          : `আজকের কিস্তি পরিশোধ / Installment #${inst.installmentNumber} Due Today`,
        body: `Loan ${inst.loanId} installment #${inst.installmentNumber} (${inst.remainingPaisa / 100} BDT) due ${inst.dueDate}.`,
        category: isOverdue ? 'overdue' : 'reminder',
        read: false,
        createdAt: serverTimestamp(),
      };
      batch.set(doc(db, 'notifications', notifId), item);
      count++;
    }
    const logId = generateUniqueRef('LOG');
    batch.set(doc(db, 'audit_logs', logId), {
      logId,
      actorUid,
      actorRole,
      action: 'DISPATCH_DUE_REMINDERS',
      targetCollection: 'notifications',
      targetId: 'batch',
      details: `Dispatched ${count} due/overdue installment reminders`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return count;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'notifications');
  }
}
