import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Globe, Lock, Moon, ShieldCheck, Sun, Monitor } from 'lucide-react';
import { motion } from 'motion/react';
import { useI18n } from '../../contexts/I18nContext';
import { useTheme } from '../../contexts/ThemeContext';
import type { LoanProduct, PublicSystemConfig } from '../../types/models';
import { BrandMark } from '../common/BrandMark';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { LoanCalculator } from '../loans/LoanCalculator';

export const LandingPage: React.FC<{
  config: PublicSystemConfig;
  products: LoanProduct[];
  onOpenAuth: (mode: 'login' | 'register') => void;
}> = ({ config, products, onOpenAuth }) => {
  const { lang, setLang, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [storyImgFailed, setStoryImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-[#070B14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a href="#top" className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            Easy Cash Wallet
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('features')}
            </a>
            <a href="#calculator" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('calculator')}
            </a>
            <a href="#security" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('security')}
            </a>
            <a href="#contact" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              {t('contact')}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              {t('signIn')}
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 lg:pt-14 lg:pb-20">
          {/* Utility Controls Row inside Hero Workspace (not in header) */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-slate-200/70 dark:border-slate-800/70 mb-10">
            <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
              <BrandMark size={28} />
              <span className="font-semibold text-slate-900 dark:text-white">{config.organizationNameBn}</span>
              <span aria-hidden="true">·</span>
              <span>{config.organizationNameEn}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">BDT (৳) · Asia/Dhaka</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'English' : 'বাংলা'}
              </button>
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-[#0E1525]">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  aria-label="Light theme"
                  className={`p-1.5 rounded-md ${theme === 'light' ? 'bg-slate-200 text-slate-900' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  aria-label="Dark theme"
                  className={`p-1.5 rounded-md ${theme === 'dark' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('system')}
                  aria-label="System theme"
                  className={`p-1.5 rounded-md ${theme === 'system' ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-6 flex flex-col justify-center space-y-6"
            >
              <h1
                className={`font-bold text-slate-900 dark:text-white ${
                  lang === 'bn' ? 'tracking-normal leading-[1.22]' : 'tracking-tight leading-[1.12]'
                }`}
                style={{ fontSize: 'clamp(2.1rem, 3.8vw, 3.4rem)', textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  <span>{lang === 'bn' ? 'অ্যাকাউন্ট খুলুন / লগইন' : 'Open Account / Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#calculator"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {t('calculator')}
                </a>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t('firstAdminNote')}
              </p>
            </motion.div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_fintech_wallet_1795855929441.jpg"
                    alt="Easy Cash Wallet Digital Financial Workspace"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-8">
                    <BrandMark size={80} />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-6">
                  <div className="grid grid-cols-3 gap-4 text-white font-mono tabular-nums text-xs sm:text-sm">
                    <div>
                      <div className="text-slate-300 text-xs font-sans">{lang === 'bn' ? 'মুদ্রা ও সময়' : 'Currency & TZ'}</div>
                      <div className="font-semibold mt-0.5">৳ BDT · Dhaka</div>
                    </div>
                    <div>
                      <div className="text-slate-300 text-xs font-sans">{lang === 'bn' ? 'হিসাব পদ্ধতি' : 'Ledger'}</div>
                      <div className="font-semibold mt-0.5">Double-Entry</div>
                    </div>
                    <div>
                      <div className="text-slate-300 text-xs font-sans">{lang === 'bn' ? 'যাচাইকরণ' : 'Verification'}</div>
                      <div className="font-semibold mt-0.5">NID + 15s Video</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento */}
        <section id="capabilities" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200 dark:border-slate-800/80">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? '০১. সম্পূর্ণ মাইক্রোফাইন্যান্স ও ওয়ালেট মডিউল' : '01. Unified Microfinance & Ledger Modules'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              {lang === 'bn'
                ? 'গ্রাহক যাচাই থেকে শুরু করে ঋণ বিতরণ, কিস্তি আদায় ও ডাবল-এন্ট্রি হিসাব — প্রতিটি ধাপ ফায়ারবেস ক্লাউডে সুরক্ষিত।'
                : 'Every operational step from KYC review to loan disbursement, installment collection, and double-entry accounting runs on verified Firestore transactions.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? '০১. গ্রাহক KYC ও ১৫-সেকেন্ড ভিডিও যাচাই' : '01. Multi-Step KYC & 15s Face Video Review'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'বাংলাদেশের ৮ বিভাগ ও ৬৪ জেলার অনুসন্ধানযোগ্য ঠিকানা, জাতীয় পরিচয়পত্রের (NID) সম্মুখ ও পেছনের ছবি এবং লাইভ ১৫-সেকেন্ড ভিডিও রেকর্ডিং। অ্যাডমিন অনুমোদনের পরই গ্রাহক ঋণের আবেদন করতে পারেন।'
                  : 'Searchable Bangladesh Division/District/Upazila directory, NID front & back capture, and 15-second camera verification video reviewed manually by authorized administrators.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? '০২. বিকাশ, নগদ ও রকেট যাচাই' : '02. Manual MFS Verification'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'ডুপ্লিকেট TrxID লক ও অ্যাডমিন ভেরিফিকেশনের মাধ্যমে আংশিক ও পূর্ণ কিস্তি পরিশোধ এবং তাৎক্ষণিক A4/৮০মিমি রসিদ।'
                  : 'Atomic Transaction ID duplicate locks, partial installment allocation, and verified A4 or 80mm thermal receipt generation.'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? '০৩. মাঠ পর্যায়ের নগদ আদায়' : '03. Field Cash Collection'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আদায় কর্মকর্তাদের জন্য আলাদা প্যানেল: আজকের নির্ধারিত ও বকেয়া তালিকা, অপরিবর্তনীয় ক্যাশ এন্ট্রি এবং দৈনিক রিপোর্ট।'
                  : 'Dedicated Collection Officer workspace for daily dues, overdue follow-ups, immutable cash entries, and instant customer receipts.'}
              </p>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {lang === 'bn' ? '০৪. ডাবল-এন্ট্রি লেজার ও ১৮+ আর্থিক রিপোর্ট' : '04. Double-Entry Financial Ledger & 18 Reports'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'আসল আদায় ও মুনাফা আয় আলাদা হিসাব, হাতে নগদ/ব্যাংক/এমএফএস ব্যালেন্স এবং CSV, Excel ও প্রিন্ট-রেডি অডিট রিপোর্ট।'
                  : 'Separates principal recovery from interest income, derives Cash/Bank/MFS balances from immutable ledger entries, and exports UTF-8 CSV/Excel/PDF reports.'}
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Calculator Section */}
        <section id="calculator" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200 dark:border-slate-800/80">
          <LoanCalculator products={products} />
        </section>

        {/* Community Trust & Security */}
        <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200 dark:border-slate-800/80">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[280px]">
              {!storyImgFailed ? (
                <img
                  src="/src/assets/images/bangladesh_entrepreneur_trust_1795855931377.jpg"
                  alt="Bangladeshi Small Business Owner Using Digital Ledger"
                  referrerPolicy="no-referrer"
                  onError={() => setStoryImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 text-slate-400">
                  <ShieldCheck className="w-16 h-16" />
                </div>
              )}
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ক্ষুদ্র প্রেরণা নিরাপত্তা ও ভূমিকা-ভিত্তিক নিয়ন্ত্রণ' : 'Enterprise Security & Role-Based Governance'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {lang === 'bn'
                  ? 'প্রতিটি আর্থিক লেনদেন সার্ভার-সাইড ফায়ারস্টোর নিয়ম এবং অ্যাটমিক ট্রানজ্যাকশন দ্বারা যাচাই করা হয়।'
                  : 'Every financial record, KYC file, and user role transition is enforced through strict Firestore security rules and immutable audit trails.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'প্রথম সুপার অ্যাডমিন লক' : 'Atomic Super Admin Lock'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'bn' ? 'প্রথম নিবন্ধনকারী স্থায়ী সুপার অ্যাডমিন; কেউ তা পরিবর্তন করতে পারবে না।' : 'First user atomically locks permanent Super Admin ownership.'}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'গ্রাহকের তথ্য সম্পূর্ণ গোপন' : 'Private Record Isolation'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lang === 'bn' ? 'কোনো গ্রাহক অন্য গ্রাহকের NID বা ঋণের তথ্য দেখতে পারবেন না।' : 'Customers can strictly read only their own profile, loans, and receipts.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer id="contact" className="border-t border-slate-200 dark:border-slate-800 py-10 bg-white dark:bg-[#0A0F1E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <div className="font-semibold text-slate-900 dark:text-white text-sm">
              Easy Cash Wallet · {config.organizationNameBn} ({config.organizationNameEn})
            </div>
            <div className="mt-1">{config.officeAddress} · {config.contactPhone}</div>
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => onOpenAuth('login')} className="hover:text-slate-900 dark:hover:text-white">
              {t('signIn')}
            </button>
            <button type="button" onClick={() => onOpenAuth('register')} className="hover:text-slate-900 dark:hover:text-white">
              {t('register')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
