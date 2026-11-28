import React, { useMemo, useState } from 'react';
import {
  Activity,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  UserCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppDataState } from '../../hooks/useAppData';
import type { UserRole } from '../../types/models';
import type { TranslationKey } from '../../utils/i18n';
import { BrandMark } from '../common/BrandMark';
import { PWAInstallButton } from '../common/PWAInstallButton';

export interface NavItem {
  id: string;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badge?: number;
}

export const AppShell: React.FC<{
  activeTab: string;
  onSelectTab: (tab: string) => void;
  data: AppDataState;
  children: React.ReactNode;
}> = ({ activeTab, onSelectTab, data, children }) => {
  const { userAccount, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const { theme, setTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const role = userAccount?.role || 'customer';
  const unreadNotifs = data.notifications.filter((n) => !n.read).length;
  const pendingKycCount = data.kycSubmissions.filter((k) => k.status === 'pending').length;
  const pendingPayCount = data.payments.filter((p) => p.status === 'pending_verification').length;
  const pendingAppCount = data.loanApplications.filter(
    (a) => a.status === 'submitted' || a.status === 'pending'
  ).length;

  const navItems: NavItem[] = useMemo(
    () => [
      // Customer navigation
      { id: 'dashboard', labelKey: 'dashboard', icon: LayoutDashboard, roles: ['customer'] },
      { id: 'kyc', labelKey: 'myKyc', icon: ShieldCheck, roles: ['customer'] },
      { id: 'apply_loan', labelKey: 'applyLoan', icon: FileCheck2, roles: ['customer'] },
      { id: 'my_loans', labelKey: 'myLoans', icon: Wallet, roles: ['customer'] },
      { id: 'submit_payment', labelKey: 'submitPayment', icon: CreditCard, roles: ['customer'] },
      { id: 'profile', labelKey: 'myProfile', icon: UserCircle2, roles: ['customer'] },

      // Staff / Admin navigation
      {
        id: 'dashboard',
        labelKey: 'dashboard',
        icon: LayoutDashboard,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer'],
      },
      {
        id: 'cash_collection',
        labelKey: 'cashCollection',
        icon: Banknote,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer'],
      },
      {
        id: 'kyc_admin',
        labelKey: 'kycManagement',
        icon: ShieldCheck,
        roles: ['super_admin', 'admin', 'employee'],
        badge: pendingKycCount,
      },
      {
        id: 'loan_apps',
        labelKey: 'loanApplications',
        icon: FileCheck2,
        roles: ['super_admin', 'admin', 'employee'],
        badge: pendingAppCount,
      },
      {
        id: 'disbursement',
        labelKey: 'loanDisbursement',
        icon: Banknote,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'active_loans',
        labelKey: 'activeLoans',
        icon: Wallet,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer'],
      },
      {
        id: 'installments_admin',
        labelKey: 'installmentManagement',
        icon: CalendarClock,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer'],
      },
      {
        id: 'payments_admin',
        labelKey: 'paymentVerification',
        icon: CheckCircle2,
        roles: ['super_admin', 'admin', 'employee'],
        badge: pendingPayCount,
      },
      {
        id: 'customers',
        labelKey: 'allCustomers',
        icon: Users,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer'],
      },
      {
        id: 'income_expense',
        labelKey: 'incomeExpenses',
        icon: Activity,
        roles: ['super_admin', 'admin', 'employee'],
      },
      {
        id: 'ledger',
        labelKey: 'financialLedger',
        icon: BookOpen,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'reports',
        labelKey: 'reports',
        icon: BarChart3,
        roles: ['super_admin', 'admin', 'employee'],
      },
      {
        id: 'officers',
        labelKey: 'collectionOfficers',
        icon: UserCheck,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'employees',
        labelKey: 'employees',
        icon: Users,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'branches',
        labelKey: 'branchManagement',
        icon: Building2,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'payment_settings',
        labelKey: 'paymentSettings',
        icon: Sliders,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'audit_logs',
        labelKey: 'auditLogs',
        icon: Activity,
        roles: ['super_admin', 'admin'],
      },
      {
        id: 'app_settings',
        labelKey: 'appSettings',
        icon: Settings,
        roles: ['super_admin'],
      },

      // Shared communication items
      {
        id: 'notifications',
        labelKey: 'notifications',
        icon: Bell,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer', 'customer'],
        badge: unreadNotifs,
      },
      {
        id: 'support',
        labelKey: 'supportTickets',
        icon: HelpCircle,
        roles: ['super_admin', 'admin', 'employee', 'collection_officer', 'customer'],
      },
    ],
    [pendingKycCount, pendingAppCount, pendingPayCount, unreadNotifs]
  );

  const visibleNav = navItems.filter((item) => item.roles.includes(role));
  const activeMeta = visibleNav.find((n) => n.id === activeTab) || visibleNav[0];

  const mobileQuickNav = useMemo(() => {
    if (role === 'customer') {
      return visibleNav.filter((i) =>
        ['dashboard', 'kyc', 'my_loans', 'submit_payment', 'support'].includes(i.id)
      );
    }
    if (role === 'collection_officer') {
      return visibleNav.filter((i) =>
        ['dashboard', 'cash_collection', 'installments_admin', 'active_loans', 'notifications'].includes(i.id)
      );
    }
    return visibleNav.filter((i) =>
      ['dashboard', 'kyc_admin', 'loan_apps', 'payments_admin', 'reports'].includes(i.id)
    );
  }, [role, visibleNav]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ title: string; subtitle: string; tab: string }> = [];
    for (const ln of data.loans) {
      if (ln.loanId.toLowerCase().includes(q) || ln.customerName.toLowerCase().includes(q)) {
        results.push({
          title: `${ln.customerName} (${ln.loanId})`,
          subtitle: `Loan · ${ln.status}`,
          tab: role === 'customer' ? 'my_loans' : 'active_loans',
        });
      }
      if (results.length >= 6) break;
    }
    if (role !== 'customer') {
      for (const u of data.users) {
        if (
          u.fullName.toLowerCase().includes(q) ||
          u.mobile.toLowerCase().includes(q) ||
          (u.customerCode || '').toLowerCase().includes(q)
        ) {
          results.push({
            title: u.fullName,
            subtitle: `${u.customerCode || u.role} · ${u.mobile || u.email}`,
            tab: 'customers',
          });
        }
        if (results.length >= 8) break;
      }
    }
    return results;
  }, [searchQuery, data.loans, data.users, role]);

  const cycleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark');
  };

  const renderSidebarContent = (isMobileDrawer = false) => (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B111E] border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark size={30} />
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">Easy Cash Wallet</div>
              <div className="text-[11px] text-slate-500 truncate">{data.publicConfig.organizationNameBn}</div>
            </div>
          )}
        </div>
        {!isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              title={collapsed && !isMobileDrawer ? t(item.labelKey) : undefined}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {(!collapsed || isMobileDrawer) && <span className="truncate">{t(item.labelKey)}</span>}
              </span>
              {(!collapsed || isMobileDrawer) && item.badge && item.badge > 0 ? (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/20 text-white' : 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
        {(!collapsed || isMobileDrawer) && userAccount && (
          <div className="px-2 py-1.5 text-xs">
            <div className="font-semibold text-slate-900 dark:text-white truncate">{userAccount.fullName}</div>
            <div className="font-mono text-[11px] uppercase text-slate-500 truncate">
              {userAccount.role.replace(/_/g, ' ')}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>{t('logout')}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 no-print ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[272px] h-full shadow-2xl">{renderSidebarContent(true)}</div>
          <div className="flex-1 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-[#0B111E]/85 backdrop-blur-md flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {activeMeta ? t(activeMeta.labelKey) : t('dashboard')}
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block truncate">
                {data.publicConfig.organizationNameBn} · Easy Cash Wallet
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Search */}
            <div className="relative hidden md:block w-56 lg:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:border-blue-500"
              />
              {searchMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] shadow-xl z-40 divide-y divide-slate-200 dark:divide-slate-800">
                  {searchMatches.map((m, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        onSelectTab(m.tab);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-900 text-xs"
                    >
                      <div className="font-semibold truncate">{m.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{m.subtitle}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
              aria-label="Toggle language"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Cycle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : theme === 'light' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Monitor className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('notifications')}
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-3.5 h-3.5" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-[10px] font-mono text-white flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Compact Bottom Navigation Bar (height ~56px, < 7% of 844px mobile viewport) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 dark:bg-[#0B111E]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 lg:hidden grid grid-cols-5 no-print">
        {mobileQuickNav.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{t(item.labelKey)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
