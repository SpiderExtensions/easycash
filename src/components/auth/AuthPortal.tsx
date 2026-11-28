import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Mail, Phone, RefreshCw, ShieldAlert, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { validateBDPhone } from '../../utils/finance';
import { BrandMark } from '../common/BrandMark';

export const AuthPortal: React.FC<{
  initialMode?: 'login' | 'register';
  onBackToLanding: () => void;
}> = ({ initialMode = 'login', onBackToLanding }) => {
  const {
    firebaseUser,
    needsEmailVerification,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    resendVerification,
    refreshAuthUser,
    logout,
  } = useAuth();
  const { lang } = useI18n();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'register' | 'forgot') => {
    setMode(next);
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await loginWithGoogle();
    } catch {
      // handled in AuthContext
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    if (mode === 'forgot') {
      if (!email.trim()) {
        setLocalError(lang === 'bn' ? 'ইমেইল ঠিকানা লিখুন।' : 'Please enter your email address.');
        return;
      }
      setBusy(true);
      try {
        await resetPassword(email);
        setInfoMessage(
          lang === 'bn'
            ? 'পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।'
            : 'Password reset link has been sent to your email.'
        );
      } catch {
        // surfaced via authError
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setLocalError(lang === 'bn' ? 'ইমেইল ও পাসওয়ার্ড দিন।' : 'Email and password are required.');
        return;
      }
      setBusy(true);
      try {
        await loginWithEmail(email, password);
      } catch {
        // surfaced via authError
      } finally {
        setBusy(false);
      }
      return;
    }

    // Registration validation
    if (fullName.trim().length < 2) {
      setLocalError(lang === 'bn' ? 'পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।' : 'Full name must be at least 2 characters.');
      return;
    }
    const phoneCheck = validateBDPhone(mobile);
    if (!phoneCheck.valid) {
      setLocalError(
        lang === 'bn'
          ? 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)।'
          : 'Enter a valid Bangladeshi mobile number (e.g. 01712345678).'
      );
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setLocalError(
        lang === 'bn'
          ? 'ইমেইল যাচাইকরণের জন্য একটি বৈধ ইমেইল দিন।'
          : 'A valid email is required for account verification.'
      );
      return;
    }
    if (password.length < 6) {
      setLocalError(lang === 'bn' ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' : 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError(lang === 'bn' ? 'পাসওয়ার্ড দুটি মেলেনি।' : 'Passwords do not match.');
      return;
    }
    if (!acceptTerms) {
      setLocalError(lang === 'bn' ? 'শর্তাবলীতে সম্মতি দিন।' : 'Please accept the Terms and Conditions.');
      return;
    }

    setBusy(true);
    try {
      await registerWithEmail({
        fullName: fullName.trim(),
        mobile: phoneCheck.normalized,
        email: email.trim(),
        password,
      });
      setInfoMessage(
        lang === 'bn'
          ? 'অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলে পাঠানো ভেরিফিকেশন লিংকে ক্লিক করুন।'
          : 'Account created! Please click the verification link sent to your email.'
      );
    } catch {
      // surfaced via authError
    } finally {
      setBusy(false);
    }
  };

  // Email verification gate screen
  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B14] p-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-5">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'bn' ? 'ইমেইল যাচাইকরণ প্রয়োজন' : 'Verify Your Email Address'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{firebaseUser.email}</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? 'নিরাপত্তার স্বার্থে আপনার ইমেইলে একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে। লিংকটি নিশ্চিত করে নিচের বাটনে ক্লিক করুন।'
              : 'For security, please click the verification link sent to your inbox, then press Refresh Verification Status below.'}
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={refreshAuthUser}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
            >
              <RefreshCw className="w-4 h-4" />
              {lang === 'bn' ? 'ভেরিফিকেশন যাচাই করুন' : 'I Have Verified — Continue'}
            </button>
            <button
              type="button"
              onClick={resendVerification}
              className="w-full py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {lang === 'bn' ? 'পুনরায় ভেরিফিকেশন ইমেইল পাঠান' : 'Resend Verification Email'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              {lang === 'bn' ? 'অন্য অ্যাকাউন্ট ব্যবহার করুন' : 'Sign out and switch account'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayError = localError || authError;
  const isProviderDisabled = displayError?.includes('operation-not-allowed');

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070B14] p-4">
      <div className="w-full max-w-md space-y-4">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {lang === 'bn' ? 'মূল পাতায় ফিরে যান' : 'Back to Home'}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Easy Cash Wallet</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">ক্ষুদ্র প্রেরণা · Secure Access</p>
            </div>
          </div>

          {/* Mode Tabs */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'লগইন' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {lang === 'bn' ? 'নিবন্ধন' : 'Register'}
              </button>
            </div>
          )}

          {/* Google Sign-In (Configured & Ready) */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
            </svg>
            <span>{lang === 'bn' ? 'Google দিয়ে নিরাপদ লগইন' : 'Continue with Google'}</span>
          </button>

          <div className="relative flex items-center text-xs text-slate-400">
            <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3">{lang === 'bn' ? 'অথবা ইমেইল ব্যবহার করুন' : 'or use email'}</span>
            <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
          </div>

          {displayError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div>{displayError}</div>
                {isProviderDisabled && (
                  <div className="mt-1 text-slate-600 dark:text-slate-300">
                    Enable Email/Password in Firebase Console → Authentication → Sign-in method, or use Google Sign-In above.
                  </div>
                )}
              </div>
            </div>
          )}

          {infoMessage && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={lang === 'bn' ? 'মোঃ আরিফুল ইসলাম' : 'Full Legal Name'}
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'মোবাইল নম্বর (বাংলাদেশ)' : 'Mobile Number (BD)'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="auth-mobile"
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {lang === 'bn' ? 'ইমেইল' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                  </label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#070B14] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    {lang === 'bn'
                      ? 'আমি ক্ষুদ্র প্রেরণা / Easy Cash Wallet-এর শর্তাবলী ও গোপনীয়তা নীতিতে সম্মত।'
                      : 'I agree to the Easy Cash Wallet Terms & Conditions and Privacy Policy.'}
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {busy
                ? lang === 'bn'
                  ? 'অপেক্ষা করুন...'
                  : 'Processing...'
                : mode === 'login'
                  ? lang === 'bn'
                    ? 'লগইন করুন'
                    : 'Sign In'
                  : mode === 'register'
                    ? lang === 'bn'
                      ? 'নিবন্ধন সম্পন্ন করুন'
                      : 'Create Account'
                    : lang === 'bn'
                      ? 'রিসেট লিংক পাঠান'
                      : 'Send Reset Link'}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-500">
              {mode === 'login' ? (
                <button type="button" onClick={() => switchMode('forgot')} className="hover:text-blue-500">
                  {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?'}
                </button>
              ) : (
                <button type="button" onClick={() => switchMode('login')} className="hover:text-blue-500">
                  {lang === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Sign In'}
                </button>
              )}
              <span>{lang === 'bn' ? 'রোল: স্বয়ংক্রিয়ভাবে নির্ধারিত' : 'Role: Auto-assigned'}</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
