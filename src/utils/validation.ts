// Validation constraints synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  FULL_NAME_MAX: 120,
  EMAIL_MAX: 160,
  MOBILE_MAX: 20,
  NID_MAX: 20,
  ADDRESS_MAX: 300,
  PURPOSE_MAX: 300,
  NOTES_MAX: 1000,
  REJECTION_MAX: 500,
  SUBJECT_MAX: 160,
  MESSAGE_MAX: 1500,
  TX_ID_MAX: 80,
};

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeTxKey(provider: string, txId: string): string {
  const cleanProvider = provider.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanTx = txId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
  return `${cleanProvider}_${cleanTx}`.slice(0, 120);
}
