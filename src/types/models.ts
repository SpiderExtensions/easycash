export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'employee'
  | 'collection_officer'
  | 'customer';

export type AccountStatus = 'active' | 'suspended' | 'pending';

export type KycStatus =
  | 'not_started'
  | 'incomplete'
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'resubmission_required';

export type LoanCategory = 'personal' | 'business' | 'emergency' | 'household' | 'other';
export type RepaymentFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';
export type CalculationMethod = 'flat' | 'reducing';

export type LoanApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'pending'
  | 'under_review'
  | 'documents_required'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'disbursement_pending'
  | 'disbursed';

export type LoanStatus = 'active' | 'completed' | 'defaulted';

export type InstallmentStatus =
  | 'upcoming'
  | 'due_today'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'rescheduled'
  | 'waived';

export type PaymentProvider = 'bkash' | 'nagad' | 'rocket' | 'cash' | 'bank_transfer';
export type PaymentVerificationStatus =
  | 'pending_verification'
  | 'verified'
  | 'rejected'
  | 'correction_requested';

export type LedgerEntryType =
  | 'disbursement'
  | 'principal_recovery'
  | 'interest_income'
  | 'service_charge'
  | 'other_income'
  | 'operating_expense'
  | 'reversal';

export interface UserAccount {
  uid: string;
  fullName: string;
  mobile: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  branchId?: string;
  kycStatus: KycStatus;
  customerCode?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerProfile {
  uid: string;
  customerCode: string;
  fullLegalName: string;
  fatherName: string;
  motherName: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  mobile: string;
  altMobile?: string;
  email: string;
  occupation: string;
  monthlyIncomePaisa: number;
  maritalStatus: 'single' | 'married' | 'divorced' | 'widowed';
  division: string;
  district: string;
  upazila: string;
  unionWard: string;
  villageArea: string;
  postalCode: string;
  presentAddress: string;
  permanentAddress: string;
  nidNumber: string;
  assignedOfficerUid?: string;
  branchId?: string;
  updatedAt?: unknown;
}

export interface KycSubmission {
  uid: string;
  customerName: string;
  nidNumber: string;
  nidFrontUrl: string;
  nidBackUrl: string;
  faceVideoUrl: string;
  status: KycStatus;
  rejectionReason?: string;
  internalNotes?: string;
  reviewedBy?: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export interface LoanProduct {
  id: string;
  nameBn: string;
  nameEn: string;
  category: LoanCategory;
  annualRateBps: number;
  calculationMethod: CalculationMethod;
  minAmountPaisa: number;
  maxAmountPaisa: number;
  serviceChargePaisa: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface LoanApplication {
  applicationId: string;
  customerUid: string;
  customerName: string;
  category: LoanCategory;
  purpose: string;
  requestedAmountPaisa: number;
  approvedAmountPaisa?: number;
  annualRateBps: number;
  calculationMethod: CalculationMethod;
  frequency: RepaymentFrequency;
  durationCount: number;
  preferredFirstDate: string;
  monthlyIncomePaisa: number;
  monthlyExpensesPaisa: number;
  existingLoanDetails?: string;
  employmentOrBusinessInfo: string;
  guarantorName: string;
  guarantorMobile: string;
  guarantorNid: string;
  guarantorRelationship: string;
  guarantorAddress: string;
  guarantorOccupation?: string;
  guarantorIncomePaisa?: number;
  guarantorConsent: boolean;
  documentUrls?: Record<string, string>;
  status: LoanApplicationStatus;
  customerConsentForModifiedAmount?: boolean;
  adminNotes?: string;
  rejectionReason?: string;
  branchId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Loan {
  loanId: string;
  applicationId: string;
  customerUid: string;
  customerName: string;
  category: LoanCategory;
  principalPaisa: number;
  interestPaisa: number;
  serviceChargePaisa: number;
  totalRepaymentPaisa: number;
  paidPrincipalPaisa: number;
  paidInterestPaisa: number;
  paidTotalPaisa: number;
  remainingPaisa: number;
  installmentCount: number;
  completedInstallments: number;
  frequency: RepaymentFrequency;
  annualRateBps: number;
  calculationMethod: CalculationMethod;
  disbursementMethod: 'cash' | 'bank_transfer' | 'mobile_wallet';
  disbursedByUid: string;
  assignedOfficerUid?: string;
  branchId?: string;
  status: LoanStatus;
  disbursedAt?: unknown;
  updatedAt?: unknown;
}

export interface Installment {
  id: string;
  loanId: string;
  customerUid: string;
  installmentNumber: number;
  dueDate: string; // YYYY-MM-DD in Asia/Dhaka
  duePaisa: number;
  principalPortionPaisa: number;
  interestPortionPaisa: number;
  paidPaisa: number;
  remainingPaisa: number;
  status: InstallmentStatus;
  paymentMethod?: string;
  rescheduleReason?: string;
  paidAt?: string;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  paymentRefId: string;
  loanId: string;
  installmentId?: string;
  installmentNumber?: number;
  customerUid: string;
  customerName: string;
  provider: PaymentProvider;
  amountPaisa: number;
  transactionId: string;
  paymentDate: string;
  screenshotUrl?: string;
  status: PaymentVerificationStatus;
  rejectionReason?: string;
  collectedByUid?: string;
  verifiedByUid?: string;
  receiptNumber?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FinancialAccount {
  accountId: string;
  name: string;
  type: 'cash' | 'bank' | 'bkash' | 'nagad' | 'rocket';
  balancePaisa: number;
  updatedAt?: unknown;
}

export interface LedgerEntry {
  entryId: string;
  referenceId: string;
  entryType: LedgerEntryType;
  debitAccount: string;
  creditAccount: string;
  amountPaisa: number;
  description: string;
  branchId?: string;
  createdByUid: string;
  createdAt?: unknown;
}

export interface IncomeExpenseRecord {
  recordId: string;
  kind: 'income' | 'expense';
  category: string;
  accountId: string;
  amountPaisa: number;
  description: string;
  branchId?: string;
  recordedByUid: string;
  dateISO: string;
  createdAt?: unknown;
}

export interface Branch {
  branchId: string;
  branchCode: string;
  name: string;
  address: string;
  managerUid?: string;
  active: boolean;
  createdAt?: unknown;
}

export interface EmployeeRecord {
  employeeId: string;
  uid?: string;
  name: string;
  mobile: string;
  email?: string;
  designation: string;
  role: 'admin' | 'employee' | 'collection_officer';
  address?: string;
  joiningDate: string;
  branchId?: string;
  status: 'active' | 'inactive';
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  title: string;
  body: string;
  category: 'kyc' | 'loan' | 'payment' | 'reminder' | 'overdue' | 'system';
  read: boolean;
  snoozedUntil?: string;
  createdAt?: unknown;
}

export interface SupportTicketReply {
  senderUid: string;
  senderName: string;
  senderRole: string;
  message: string;
  timestampISO: string;
}

export interface SupportTicket {
  ticketId: string;
  customerUid: string;
  customerName: string;
  category: 'complaint' | 'question' | 'payment_issue' | 'assistance';
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  assignedToUid?: string;
  internalNotes?: string;
  replies?: SupportTicketReply[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface PaymentProviderConfig {
  enabled: boolean;
  number: string;
  accountType: 'Personal' | 'Merchant' | 'Agent';
  instructionsBn: string;
  instructionsEn: string;
}

export interface PublicSystemConfig {
  organizationNameBn: string;
  organizationNameEn: string;
  officeAddress: string;
  contactPhone: string;
  paymentProviders: {
    bkash: PaymentProviderConfig;
    nagad: PaymentProviderConfig;
    rocket: PaymentProviderConfig;
  };
  reminderSchedule: {
    oneDayBefore: boolean;
    onDueDate: boolean;
    oneHourOverdue: boolean;
    twentyFourHoursOverdue: boolean;
  };
  updatedAt?: unknown;
}
