# Security Specification — Easy Cash Wallet (ক্ষুদ্র প্রেরণা)

## 1. Data Invariants
1. **First Super Admin Ownership**: `/system_settings/bootstrap` can be created exactly once when it does not exist, atomically locking `superAdminUid == request.auth.uid`. Updates and deletes are permanently denied.
2. **Role Escalation Prevention**: Public registration (`users/{uid}` and `roles/{uid}`) may only assign `role: "customer"`. Only `super_admin` may promote a user to `admin`, `employee`, or `collection_officer`, and no user can ever replace or create a second `super_admin`.
3. **PII & Private Record Isolation**: `customer_profiles/{uid}`, `kyc_submissions/{uid}`, `loan_applications`, `loans`, `installments`, `payments`, `notifications`, and `support_tickets` are readable only by the owning customer (`uid == request.auth.uid`) or authorized staff (`isStaff()`).
4. **Immutable Financial Ledger & Audit Logs**: `ledger_entries` and `audit_logs` are append-only (`allow update, delete: if false`). Reversals must be separate compensating entries.
5. **No Self-Verified Payments**: Customers may only create `payments` with `status: "pending_verification"` and `payment_tx_locks/{txKey}` must not already exist. Only `admin` or `super_admin` may transition a payment to `verified` or `rejected`.
6. **Collection Officer Immutability**: Collection officers may record `cash` collections, but cannot edit or delete confirmed payments.
7. **Approved KYC Gate for Loan Applications**: Customers cannot submit `loan_applications` unless their `users/{uid}.kycStatus == "approved"`.
8. **Strict Server Timestamps**: `createdAt`, `updatedAt`, `submittedAt`, `disbursedAt`, `initializedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Signup**: Customer sends `users/{uid}` with `role: "super_admin"` or `"admin"` after bootstrap exists -> `PERMISSION_DENIED`.
2. **Bootstrap Hijack**: Admin attempts `set` or `update` on `/system_settings/bootstrap` after initialization -> `PERMISSION_DENIED`.
3. **Self-Promotion**: Customer or Admin attempts `update` on `/roles/{uid}` changing `role` to `"super_admin"` -> `PERMISSION_DENIED`.
4. **Unverified Email Spoofing**: Attacker signs in with `email` matching admin email but `email_verified: false` -> `PERMISSION_DENIED`.
5. **Cross-Customer PII Read**: Customer A requests `get` or `list` on `customer_profiles/{customerB}` or `loans` where `customerUid != request.auth.uid` -> `PERMISSION_DENIED`.
6. **Self-Approved KYC**: Customer attempts `update` on `kyc_submissions/{uid}` setting `status: "approved"` -> `PERMISSION_DENIED`.
7. **Self-Verified bKash Payment**: Customer creates `payments/{id}` with `status: "verified"` -> `PERMISSION_DENIED`.
8. **Duplicate Transaction ID Replay**: Customer creates `payment_tx_locks/{txKey}` when `txKey` already exists -> `PERMISSION_DENIED`.
9. **Ledger Tampering**: Employee or Admin attempts `update` or `delete` on `ledger_entries/{entryId}` -> `PERMISSION_DENIED`.
10. **Collection Officer Deletion**: Collection officer attempts `delete` on `payments/{paymentId}` -> `PERMISSION_DENIED`.
11. **Shadow Field Injection**: Customer includes ghost field `isVerified: true` or `creditScore: 999` on `loan_applications` -> `PERMISSION_DENIED`.
12. **Path Poisoning / DoW**: Attacker attempts `create` with a 1500-char document ID or 50KB `purpose` string -> `PERMISSION_DENIED`.
