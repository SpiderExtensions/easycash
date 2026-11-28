import React, { useState } from 'react';
import { Save, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { saveLoanProduct, updatePublicSystemConfig } from '../../services/firestoreService';
import type { CalculationMethod, LoanProduct, PublicSystemConfig } from '../../types/models';
import { toPaisa } from '../../utils/finance';

export const SettingsView: React.FC<{
  mode: 'payment_settings' | 'app_settings';
  config: PublicSystemConfig;
  products: LoanProduct[];
}> = ({ mode, config, products }) => {
  const { userAccount } = useAuth();
  const [draft, setDraft] = useState<Omit<PublicSystemConfig, 'updatedAt'>>({
    organizationNameBn: config.organizationNameBn,
    organizationNameEn: config.organizationNameEn,
    officeAddress: config.officeAddress,
    contactPhone: config.contactPhone,
    paymentProviders: JSON.parse(JSON.stringify(config.paymentProviders)),
    reminderSchedule: { ...config.reminderSchedule },
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Loan product editor state
  const [editingProd, setEditingProd] = useState<LoanProduct | null>(products[0] || null);
  const [ratePct, setRatePct] = useState(String((products[0]?.annualRateBps || 1200) / 100));
  const [method, setMethod] = useState<CalculationMethod>(products[0]?.calculationMethod || 'flat');
  const [serviceBDT, setServiceBDT] = useState(String((products[0]?.serviceChargePaisa || 0) / 100));

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updatePublicSystemConfig(draft, userAccount.uid, userAccount.role);
      setFeedback('System configuration saved to Firestore.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd || !userAccount) return;
    setBusy(true);
    setFeedback(null);
    try {
      await saveLoanProduct(
        {
          ...editingProd,
          annualRateBps: Math.round(Number(ratePct || 12) * 100),
          calculationMethod: method,
          serviceChargePaisa: toPaisa(serviceBDT || '0'),
        },
        userAccount.uid,
        userAccount.role
      );
      setFeedback(`Updated loan product ${editingProd.nameEn}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save loan product');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {mode === 'payment_settings' ? 'MFS Payment Provider Settings' : 'Organization, Products & Reminder Settings'}
        </h2>
        <p className="text-xs text-slate-500">
          Updates apply live for all customers and staff across Easy Cash Wallet
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      <form onSubmit={handleSaveConfig} className="space-y-6">
        {mode === 'payment_settings' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(['bkash', 'nagad', 'rocket'] as const).map((key) => {
              const prov = draft.paymentProviders[key];
              return (
                <div
                  key={key}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold uppercase">{key}</span>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prov.enabled}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            paymentProviders: {
                              ...d.paymentProviders,
                              [key]: { ...prov, enabled: e.target.checked },
                            },
                          }))
                        }
                      />
                      <span>Enabled</span>
                    </label>
                  </div>

                  <div>
                    <label className="block text-slate-500 mb-1">Wallet Number</label>
                    <input
                      type="text"
                      value={prov.number}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          paymentProviders: {
                            ...d.paymentProviders,
                            [key]: { ...prov, number: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-500 mb-1">Account Type</label>
                    <select
                      value={prov.accountType}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          paymentProviders: {
                            ...d.paymentProviders,
                            [key]: { ...prov, accountType: e.target.value as 'Personal' | 'Merchant' | 'Agent' },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    >
                      <option value="Personal">Personal</option>
                      <option value="Merchant">Merchant</option>
                      <option value="Agent">Agent</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-500 mb-1">Instructions (English)</label>
                    <textarea
                      rows={2}
                      value={prov.instructionsEn}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          paymentProviders: {
                            ...d.paymentProviders,
                            [key]: { ...prov, instructionsEn: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4 text-xs">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Settings className="w-4 h-4 text-blue-500" />
                <span>Organization Profile</span>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Organization Name (Bangla)</label>
                <input
                  type="text"
                  value={draft.organizationNameBn}
                  onChange={(e) => setDraft((d) => ({ ...d, organizationNameBn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Organization Name (English)</label>
                <input
                  type="text"
                  value={draft.organizationNameEn}
                  onChange={(e) => setDraft((d) => ({ ...d, organizationNameEn: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Office Address</label>
                <input
                  type="text"
                  value={draft.officeAddress}
                  onChange={(e) => setDraft((d) => ({ ...d, officeAddress: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={draft.contactPhone}
                  onChange={(e) => setDraft((d) => ({ ...d, contactPhone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4 text-xs">
              <div className="text-sm font-semibold">Installment Reminder Schedule</div>
              {(
                [
                  ['oneDayBefore', '1 day before installment due date'],
                  ['onDueDate', 'On installment due date (09:00 Asia/Dhaka)'],
                  ['oneHourOverdue', '1 hour after missed installment'],
                  ['twentyFourHoursOverdue', '24 hours after missed installment'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 cursor-pointer">
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={draft.reminderSchedule[key]}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        reminderSchedule: { ...d.reminderSchedule, [key]: e.target.checked },
                      }))
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{busy ? 'Saving...' : 'Save System Settings'}</span>
        </button>
      </form>

      {mode === 'app_settings' && (
        <form
          onSubmit={handleSaveProduct}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4 text-xs"
        >
          <div className="text-sm font-semibold">Configure Loan Product Interest & Fees</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={editingProd?.id || ''}
              onChange={(e) => {
                const found = products.find((p) => p.id === e.target.value) || null;
                setEditingProd(found);
                if (found) {
                  setRatePct(String(found.annualRateBps / 100));
                  setMethod(found.calculationMethod);
                  setServiceBDT(String(found.serviceChargePaisa / 100));
                }
              }}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.nameEn} ({p.nameBn})</option>
              ))}
            </select>

            <input
              type="number"
              step="0.5"
              value={ratePct}
              onChange={(e) => setRatePct(e.target.value)}
              placeholder="Annual Rate %"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
            />

            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as CalculationMethod)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            >
              <option value="flat">Flat Rate</option>
              <option value="reducing">Reducing Balance</option>
            </select>

            <input
              type="number"
              value={serviceBDT}
              onChange={(e) => setServiceBDT(e.target.value)}
              placeholder="Service Charge (BDT)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
            />
          </div>

          <button
            type="submit"
            disabled={busy || !editingProd}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Update Loan Product
          </button>
        </form>
      )}
    </div>
  );
};
