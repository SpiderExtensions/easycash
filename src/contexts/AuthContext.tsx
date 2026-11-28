import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
import { ensureUserAccountAndBootstrap } from '../services/firestoreService';
import type { UserAccount } from '../types/models';

interface AuthContextValue {
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  authReady: boolean;
  dbConnected: boolean;
  needsEmailVerification: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (params: { fullName: string; mobile: string; email: string; password: string }) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    testConnection().then((ok) => setDbConnected(ok));
  }, []);

  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      setFirebaseUser(user);

      if (!user) {
        setUserAccount(null);
        setAuthReady(true);
        return;
      }

      // Only bootstrap & listen when email is verified (required by Firestore security rules)
      if (!user.emailVerified) {
        setUserAccount(null);
        setAuthReady(true);
        return;
      }

      try {
        await ensureUserAccountAndBootstrap({
          uid: user.uid,
          email: user.email || `${user.uid}@easycash.local`,
          fullName: user.displayName || user.email?.split('@')[0] || 'Member',
          mobile: user.phoneNumber || '',
        });

        const path = `users/${user.uid}`;
        unsubUserDoc = onSnapshot(
          doc(db, 'users', user.uid),
          (snap) => {
            if (snap.exists()) {
              setUserAccount(snap.data() as UserAccount);
            }
            setAuthReady(true);
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, path);
          }
        );
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Authentication initialization failed');
        setAuthReady(true);
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, []);

  const formatAuthError = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    if (code === 'auth/unauthorized-domain') {
      return `এই ডোমেইনটি (${host}) এখনো Firebase Authorized Domains-এ যুক্ত করা হয়নি। Firebase Console → Authentication → Settings → Authorized domains-এ "${host}" যোগ করুন।`;
    }
    if (code === 'auth/operation-not-allowed') {
      return 'Firebase Console → Authentication → Sign-in method থেকে এই লগইন পদ্ধতিটি (Google বা Email/Password) Enable করুন।';
    }
    if (code === 'auth/popup-blocked') {
      return 'ব্রাউজার পপ-আপ ব্লক করেছে। অনুগ্রহ করে পপ-আপ অনুমতি দিয়ে আবার চেষ্টা করুন।';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার যাচাই করুন।';
    }
    if (code === 'auth/email-already-in-use') {
      return 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট তৈরি করা হয়েছে। অনুগ্রহ করে লগইন করুন।';
    }
    return err instanceof Error ? err.message : fallback;
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Google Sign-In failed'));
      throw err;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Email login failed'));
      throw err;
    }
  };

  const registerWithEmail = async (params: {
    fullName: string;
    mobile: string;
    email: string;
    password: string;
  }) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
      await updateProfile(cred.user, { displayName: params.fullName.trim() });
      await sendEmailVerification(cred.user);
      // Store intended mobile temporarily in sessionStorage until email verification completes
      sessionStorage.setItem(`ecw_pending_mobile_${cred.user.uid}`, params.mobile);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Registration failed'));
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthUser = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      const updated = auth.currentUser;
      setFirebaseUser({ ...updated } as User);
      if (updated.emailVerified) {
        const pendingMobile = sessionStorage.getItem(`ecw_pending_mobile_${updated.uid}`) || '';
        await ensureUserAccountAndBootstrap({
          uid: updated.uid,
          email: updated.email || '',
          fullName: updated.displayName || 'Member',
          mobile: pendingMobile,
        });
        sessionStorage.removeItem(`ecw_pending_mobile_${updated.uid}`);
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userAccount,
        authReady,
        dbConnected,
        needsEmailVerification: Boolean(firebaseUser && !firebaseUser.emailVerified),
        authError,
        clearAuthError: () => setAuthError(null),
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        resendVerification,
        refreshAuthUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
