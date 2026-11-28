import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PUBLIC_CONFIG,
  DEFAULT_PRODUCTS,
} from '../services/firestoreService';
import type {
  AuditLog,
  Branch,
  CustomerProfile,
  EmployeeRecord,
  FinancialAccount,
  IncomeExpenseRecord,
  Installment,
  KycSubmission,
  LedgerEntry,
  Loan,
  LoanApplication,
  LoanProduct,
  NotificationItem,
  PaymentRecord,
  PublicSystemConfig,
  SupportTicket,
  UserAccount,
} from '../types/models';

export interface AppDataState {
  loading: boolean;
  publicConfig: PublicSystemConfig;
  loanProducts: LoanProduct[];
  customerProfile: CustomerProfile | null;
  kycSubmission: KycSubmission | null;
  users: UserAccount[];
  customerProfiles: CustomerProfile[];
  kycSubmissions: KycSubmission[];
  loanApplications: LoanApplication[];
  loans: Loan[];
  installments: Installment[];
  payments: PaymentRecord[];
  financialAccounts: FinancialAccount[];
  ledgerEntries: LedgerEntry[];
  incomeRecords: IncomeExpenseRecord[];
  expenseRecords: IncomeExpenseRecord[];
  branches: Branch[];
  employees: EmployeeRecord[];
  notifications: NotificationItem[];
  supportTickets: SupportTicket[];
  auditLogs: AuditLog[];
}

export function useAppData(userAccount: UserAccount | null): AppDataState {
  const [loading, setLoading] = useState(true);
  const [publicConfig, setPublicConfig] = useState<PublicSystemConfig>(DEFAULT_PUBLIC_CONFIG);
  const [loanProducts, setLoanProducts] = useState<LoanProduct[]>(DEFAULT_PRODUCTS as LoanProduct[]);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [kycSubmission, setKycSubmission] = useState<KycSubmission | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [customerProfiles, setCustomerProfiles] = useState<CustomerProfile[]>([]);
  const [kycSubmissions, setKycSubmissions] = useState<KycSubmission[]>([]);
  const [loanApplications, setLoanApplications] = useState<LoanApplication[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [financialAccounts, setFinancialAccounts] = useState<FinancialAccount[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [incomeRecords, setIncomeRecords] = useState<IncomeExpenseRecord[]>([]);
  const [expenseRecords, setExpenseRecords] = useState<IncomeExpenseRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Public config & loan products (safe for all users including landing page)
  useEffect(() => {
    const unsubCfg = onSnapshot(
      doc(db, 'system_settings', 'public_config'),
      (snap) => {
        if (snap.exists()) setPublicConfig(snap.data() as PublicSystemConfig);
      },
      () => {
        // Fallback to default config silently on pre-seed
      }
    );

    const unsubProd = onSnapshot(
      collection(db, 'loan_products'),
      (snap) => {
        if (!snap.empty) {
          setLoanProducts(snap.docs.map((d) => d.data() as LoanProduct));
        }
      },
      () => {
        // Fallback to default products
      }
    );

    return () => {
      unsubCfg();
      unsubProd();
    };
  }, []);

  // Authenticated role-scoped listeners
  useEffect(() => {
    if (!userAccount) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubs: Array<() => void> = [];
    const isStaff =
      userAccount.role === 'super_admin' ||
      userAccount.role === 'admin' ||
      userAccount.role === 'employee' ||
      userAccount.role === 'collection_officer';
    const isAdmin = userAccount.role === 'super_admin' || userAccount.role === 'admin';

    // Notifications (own for customer, all or own for staff)
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(100))
          : query(
              collection(db, 'notifications'),
              where('recipientUid', '==', userAccount.uid),
              orderBy('createdAt', 'desc'),
              limit(50)
            ),
        (snap) => setNotifications(snap.docs.map((d) => d.data() as NotificationItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Support Tickets
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'support_tickets'), orderBy('createdAt', 'desc'), limit(150))
          : query(
              collection(db, 'support_tickets'),
              where('customerUid', '==', userAccount.uid),
              orderBy('createdAt', 'desc'),
              limit(50)
            ),
        (snap) => setSupportTickets(snap.docs.map((d) => d.data() as SupportTicket)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'support_tickets')
      )
    );

    // Customer's own profile & KYC doc
    unsubs.push(
      onSnapshot(
        doc(db, 'customer_profiles', userAccount.uid),
        (snap) => setCustomerProfile(snap.exists() ? (snap.data() as CustomerProfile) : null),
        (err) => handleFirestoreError(err, OperationType.GET, `customer_profiles/${userAccount.uid}`)
      )
    );
    unsubs.push(
      onSnapshot(
        doc(db, 'kyc_submissions', userAccount.uid),
        (snap) => setKycSubmission(snap.exists() ? (snap.data() as KycSubmission) : null),
        (err) => handleFirestoreError(err, OperationType.GET, `kyc_submissions/${userAccount.uid}`)
      )
    );

    // Loan applications
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'loan_applications'), orderBy('createdAt', 'desc'), limit(250))
          : query(
              collection(db, 'loan_applications'),
              where('customerUid', '==', userAccount.uid),
              orderBy('createdAt', 'desc'),
              limit(50)
            ),
        (snap) => setLoanApplications(snap.docs.map((d) => d.data() as LoanApplication)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'loan_applications')
      )
    );

    // Loans
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'loans'), orderBy('disbursedAt', 'desc'), limit(300))
          : query(
              collection(db, 'loans'),
              where('customerUid', '==', userAccount.uid),
              orderBy('disbursedAt', 'desc'),
              limit(50)
            ),
        (snap) => setLoans(snap.docs.map((d) => d.data() as Loan)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'loans')
      )
    );

    // Installments
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'installments'), limit(600))
          : query(
              collection(db, 'installments'),
              where('customerUid', '==', userAccount.uid),
              orderBy('dueDate', 'asc'),
              limit(200)
            ),
        (snap) => setInstallments(snap.docs.map((d) => d.data() as Installment)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'installments')
      )
    );

    // Payments
    unsubs.push(
      onSnapshot(
        isStaff
          ? query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(300))
          : query(
              collection(db, 'payments'),
              where('customerUid', '==', userAccount.uid),
              orderBy('createdAt', 'desc'),
              limit(100)
            ),
        (snap) => {
          setPayments(snap.docs.map((d) => d.data() as PaymentRecord));
          setLoading(false);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
      )
    );

    if (isStaff) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(400)),
          (snap) => setUsers(snap.docs.map((d) => d.data() as UserAccount)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customer_profiles'), limit(400)),
          (snap) => setCustomerProfiles(snap.docs.map((d) => d.data() as CustomerProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'customer_profiles')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'kyc_submissions'), orderBy('submittedAt', 'desc'), limit(250)),
          (snap) => setKycSubmissions(snap.docs.map((d) => d.data() as KycSubmission)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'kyc_submissions')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'financial_accounts'),
          (snap) => setFinancialAccounts(snap.docs.map((d) => d.data() as FinancialAccount)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'financial_accounts')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'ledger_entries'), orderBy('createdAt', 'desc'), limit(300)),
          (snap) => setLedgerEntries(snap.docs.map((d) => d.data() as LedgerEntry)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'ledger_entries')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'income_records'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => setIncomeRecords(snap.docs.map((d) => d.data() as IncomeExpenseRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'income_records')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'expense_records'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => setExpenseRecords(snap.docs.map((d) => d.data() as IncomeExpenseRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'expense_records')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'branches'),
          (snap) => setBranches(snap.docs.map((d) => d.data() as Branch)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'branches')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'employees'),
          (snap) => setEmployees(snap.docs.map((d) => d.data() as EmployeeRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'employees')
        )
      );
    }

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(250)),
          (snap) => setAuditLogs(snap.docs.map((d) => d.data() as AuditLog)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'audit_logs')
        )
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [userAccount]);

  return {
    loading,
    publicConfig,
    loanProducts,
    customerProfile,
    kycSubmission,
    users,
    customerProfiles,
    kycSubmissions,
    loanApplications,
    loans,
    installments,
    payments,
    financialAccounts,
    ledgerEntries,
    incomeRecords,
    expenseRecords,
    branches,
    employees,
    notifications,
    supportTickets,
    auditLogs,
  };
}
