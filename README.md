# Easy Cash Wallet — ক্ষুদ্র প্রেরণা (Khudro Prerona)

Full-stack digital microfinance, loan management, KYC verification, manual MFS payment verification, cash collection, and double-entry accounting PWA built with React, TypeScript, Tailwind CSS v4, and Google Firebase.

## Core Capabilities

- **Atomic First Super Admin Ownership**: The first verified account automatically claims the permanent Super Admin lock (`/system_settings/bootstrap`) inside a Firestore transaction and Security Rules check (`getAfter`). Subsequent registrations always receive `customer`.
- **Bangladesh Microfinance KYC**: Full demographic profile, Bangladesh 8 Divisions -> 64 Districts -> Upazilas selector, NID validation (10/13/17 digits), BD mobile validation (`013`–`019`), NID front/back photo uploads, and in-browser **15-second live selfie video capture** uploaded to Firebase Storage.
- **Financial & Double-Entry Precision**: All currency amounts use integer `paisa` (`1 BDT = 100 paisa`), BigInt rounding for Flat Rate and Reducing Balance schedules, exact final-installment reconciliation, and immutable double-entry `ledger_entries` separating principal disbursement, principal recovery, interest income, and operating expenses.
- **Multi-Role Portals**: `super_admin`, `admin`, `employee`, `collection_officer`, and `customer`, enforced both in UI routing and `firestore.rules`.
- **Receipts & Reports**: Printable A4/PDF and 80mm thermal receipts, Loan Agreements, No Dues Certificates, and 18 live reports with UTF-8 CSV and Excel XML (`.xls`) exports.
- **PWA Installable**: Offline asset caching, Web App Manifest, and browser install prompts.

## Local Setup & Verification

```bash
npm install
npm run test:unit     # Unit tests (finance calculations + Firestore security rule checks)
npm run lint          # TypeScript check + ESLint on firestore.rules
npm run build         # Production build into dist/
npm run dev           # Local Vite / Express server on port 3000
```

## Firebase Configuration Checklist

1. Enable **Email/Password** and **Google** providers in Firebase Console -> Authentication -> Sign-in method.
2. Add your local, preview, and Vercel production domain(s) to **Authentication -> Settings -> Authorized domains**.
3. Deploy rules and composite indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
4. (Optional, Blaze Plan) Deploy scheduled hourly reminder Cloud Function:
   ```bash
   cd functions && npm install && npm run build && cd ..
   firebase deploy --only functions
   ```

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the GitHub repository in Vercel (`vercel.json` is pre-configured with SPA rewrites and security headers).
3. Ensure `firebase-applet-config.json` (containing public Firebase web client identifiers) or `VITE_FIREBASE_*` environment variables are present, and add your `*.vercel.app` domain to Firebase Authorized Domains.
