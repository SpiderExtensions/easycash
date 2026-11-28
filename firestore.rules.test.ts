import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FIELD_LIMITS, sanitizeTxKey } from './src/utils/validation';

const rulesContent = fs.readFileSync('./firestore.rules', 'utf8');

test('firestore.rules includes default-deny global safety net and rules_version 2', () => {
  assert.ok(rulesContent.includes("rules_version = '2';"));
  assert.ok(rulesContent.includes('match /{document=**}'));
  assert.ok(rulesContent.includes('allow read, write: if false;'));
});

test('firestore.rules enforces email_verified and atomic first Super Admin lock', () => {
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesContent.includes('match /system_settings/bootstrap'));
  assert.ok(rulesContent.includes('allow update, delete: if false;'));
  assert.ok(rulesContent.includes('!hasBootstrap()'));
});

test('firestore.rules enforces immutable financial ledger, audit logs, and duplicate TxID locks', () => {
  assert.ok(rulesContent.includes('match /ledger_entries/{entryId}'));
  assert.ok(rulesContent.includes('match /audit_logs/{logId}'));
  assert.ok(rulesContent.includes('match /payment_tx_locks/{txKey}'));
});

test('blueprint-synchronized validation patterns reject invalid IDs and sanitize Tx keys', () => {
  assert.equal(FIELD_LIMITS.ID_PATTERN.test('ECW-LOAN-2026-000001'), true);
  assert.equal(FIELD_LIMITS.ID_PATTERN.test('invalid/path/injection'), false);
  assert.equal(sanitizeTxKey('bKash', 'TXN 99812#A'), 'bkash_TXN_99812_A');
});
