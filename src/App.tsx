import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider } from './contexts/I18nContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { useAppData } from './hooks/useAppData';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { OfflineIndicator } from './components/common/PWAInstallButton';
import { LandingPage } from './components/landing/LandingPage';
import { AuthPortal } from './components/auth/AuthPortal';
import { AppShell } from './components/layout/AppShell';
import { CustomerDashboard } from './components/customer/CustomerDashboard';
import { CustomerProfileView } from './components/customer/CustomerProfileView';
import { KycWorkflow } from './components/kyc/KycWorkflow';
import { LoanApplicationForm } from './components/loans/LoanApplicationForm';
import { MyLoansView } from './components/loans/MyLoansView';
import { SupportCenterView } from './components/support/SupportCenterView';
import { NotificationsView } from './components/notifications/NotificationsView';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { KycManagementView } from './components/admin/KycManagementView';
import { LoanManagementView } from './components/admin/LoanManagementView';
import { InstallmentManagementView } from './components/admin/InstallmentManagementView';
import { PaymentVerificationView } from './components/admin/PaymentVerificationView';
import { CashCollectionView } from './components/admin/CashCollectionView';
import { AccountingLedgerView } from './components/admin/AccountingLedgerView';
import { OrganizationView } from './components/admin/OrganizationView';
import { ReportsView } from './components/admin/ReportsView';
import { SettingsView } from './components/admin/SettingsView';

const AppRouter: React.FC = () => {
  const { firebaseUser, userAccount, authReady, needsEmailVerification } = useAuth();
  const data = useAppData(userAccount);

  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('auth=1')) {
      return 'login';
    }
    return null;
  });
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    if (userAccount) {
      setAuthModalMode(null);
      setActiveTab('dashboard');
    }
  }, [userAccount?.uid]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B14] text-slate-600 dark:text-slate-300 text-sm">
        Loading Easy Cash Wallet...
      </div>
    );
  }

  // If signed in with unverified email, show verification gate inside AuthPortal
  if (firebaseUser && needsEmailVerification) {
    return (
      <AuthPortal
        initialMode="login"
        onBackToLanding={() => setAuthModalMode(null)}
      />
    );
  }

  // Unauthenticated view: either AuthPortal or Public Landing Page
  if (!userAccount) {
    if (authModalMode) {
      return (
        <AuthPortal
          initialMode={authModalMode}
          onBackToLanding={() => setAuthModalMode(null)}
        />
      );
    }
    return (
      <LandingPage
        config={data.publicConfig}
        products={data.loanProducts}
        onOpenAuth={(mode) => setAuthModalMode(mode)}
      />
    );
  }

  const isCustomer = userAccount.role === 'customer';

  const renderWorkspace = () => {
    if (isCustomer) {
      switch (activeTab) {
        case 'kyc':
          return <KycWorkflow existingProfile={data.customerProfile} existingKyc={data.kycSubmission} />;
        case 'apply_loan':
          return (
            <LoanApplicationForm
              products={data.loanProducts}
              applications={data.loanApplications}
              onGoToKyc={() => setActiveTab('kyc')}
            />
          );
        case 'my_loans':
          return (
            <MyLoansView
              loans={data.loans}
              installments={data.installments}
              payments={data.payments}
              config={data.publicConfig}
            />
          );
        case 'submit_payment':
          return (
            <MyLoansView
              loans={data.loans}
              installments={data.installments}
              payments={data.payments}
              config={data.publicConfig}
              defaultShowPayment
            />
          );
        case 'profile':
          return <CustomerProfileView profile={data.customerProfile} kyc={data.kycSubmission} />;
        case 'notifications':
          return <NotificationsView notifications={data.notifications} installments={data.installments} />;
        case 'support':
          return <SupportCenterView tickets={data.supportTickets} />;
        default:
          return (
            <CustomerDashboard
              loans={data.loans}
              installments={data.installments}
              payments={data.payments}
              applications={data.loanApplications}
              notifications={data.notifications}
              onNavigate={setActiveTab}
            />
          );
      }
    }

    // Staff / Officer / Admin / Super Admin Views
    switch (activeTab) {
      case 'cash_collection':
        return <CashCollectionView loans={data.loans} payments={data.payments} config={data.publicConfig} />;
      case 'kyc_admin':
        return <KycManagementView submissions={data.kycSubmissions} profiles={data.customerProfiles} />;
      case 'loan_apps':
        return (
          <LoanManagementView
            mode="applications"
            applications={data.loanApplications}
            loans={data.loans}
            users={data.users}
            config={data.publicConfig}
          />
        );
      case 'disbursement':
        return (
          <LoanManagementView
            mode="disbursement"
            applications={data.loanApplications}
            loans={data.loans}
            users={data.users}
            config={data.publicConfig}
          />
        );
      case 'active_loans':
        return (
          <LoanManagementView
            mode="active_loans"
            applications={data.loanApplications}
            loans={data.loans}
            users={data.users}
            config={data.publicConfig}
          />
        );
      case 'installments_admin':
        return <InstallmentManagementView installments={data.installments} loans={data.loans} />;
      case 'payments_admin':
        return <PaymentVerificationView payments={data.payments} loans={data.loans} config={data.publicConfig} />;
      case 'income_expense':
        return (
          <AccountingLedgerView
            mode="income_expense"
            accounts={data.financialAccounts}
            ledgerEntries={data.ledgerEntries}
            incomeRecords={data.incomeRecords}
            expenseRecords={data.expenseRecords}
          />
        );
      case 'ledger':
        return (
          <AccountingLedgerView
            mode="ledger"
            accounts={data.financialAccounts}
            ledgerEntries={data.ledgerEntries}
            incomeRecords={data.incomeRecords}
            expenseRecords={data.expenseRecords}
          />
        );
      case 'customers':
      case 'officers':
      case 'employees':
      case 'branches':
      case 'audit_logs':
        return (
          <OrganizationView
            mode={activeTab}
            users={data.users}
            customerProfiles={data.customerProfiles}
            employees={data.employees}
            branches={data.branches}
            auditLogs={data.auditLogs}
          />
        );
      case 'reports':
        return <ReportsView data={data} />;
      case 'payment_settings':
      case 'app_settings':
        return (
          <SettingsView
            mode={activeTab}
            config={data.publicConfig}
            products={data.loanProducts}
          />
        );
      case 'notifications':
        return <NotificationsView notifications={data.notifications} installments={data.installments} />;
      case 'support':
        return <SupportCenterView tickets={data.supportTickets} />;
      default:
        return <AdminDashboard data={data} onNavigate={setActiveTab} />;
    }
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={setActiveTab} data={data}>
      {renderWorkspace()}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <AppRouter />
            <OfflineIndicator />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
