import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type { AppDataState } from '../../hooks/useAppData';
import { downloadCsv, downloadExcelXml } from '../../utils/export';
import { formatBDT, formatDateDDMMYYYY, getTodayDhakaISO } from '../../utils/finance';

const REPORT_TYPES = [
  { id: 'daily_collection', label: 'Daily Collection Report' },
  { id: 'monthly_collection', label: 'Monthly Collection Report' },
  { id: 'disbursement', label: 'Loan Disbursement Report' },
  { id: 'overdue', label: 'Overdue Installment Report' },
  { id: 'defaulters', label: 'Defaulted Customer Report' },
  { id: 'officer_performance', label: 'Collection Officer Performance' },
  { id: 'kyc_status', label: 'KYC Status & Verification Report' },
  { id: 'provider_breakdown', label: 'bKash / Nagad / Rocket / Cash Report' },
  { id: 'income_statement', label: 'Income Statement Report' },
  { id: 'expense_report', label: 'Expense Report' },
  { id: 'profit_loss', label: 'Net Profit & Loss Report' },
  { id: 'cash_flow', label: 'Cash Flow & Account Balance Report' },
  { id: 'branch_performance', label: 'Branch Performance Report' },
  { id: 'portfolio_aging', label: 'Loan Portfolio Aging Report' },
  { id: 'customer_statement', label: 'Customer Ledger Statement' },
  { id: 'audit_activity', label: 'Audit & Activity Report' },
  { id: 'approved_pending', label: 'Approved & Pending Loans Report' },
  { id: 'interest_summary', label: 'Interest / Profit Summary Report' },
] as const;

type ReportId = (typeof REPORT_TYPES)[number]['id'];

export const ReportsView: React.FC<{ data: AppDataState }> = ({ data }) => {
  const { lang } = useI18n();
  const todayISO = getTodayDhakaISO();
  const [reportId, setReportId] = useState<ReportId>('daily_collection');

  const tableData = useMemo((): { headers: string[]; rows: Array<Array<string | number>> } => {
    switch (reportId) {
      case 'daily_collection':
      case 'monthly_collection':
        return {
          headers: ['Receipt/Ref', 'Date', 'Customer', 'Loan ID', 'Provider', 'TrxID', 'Amount (BDT)', 'Status'],
          rows: data.payments
            .filter((p) => (reportId === 'daily_collection' ? p.paymentDate === todayISO : true))
            .map((p) => [
              p.receiptNumber || p.paymentRefId,
              formatDateDDMMYYYY(p.paymentDate),
              p.customerName,
              p.loanId,
              p.provider.toUpperCase(),
              p.transactionId,
              Number((p.amountPaisa / 100).toFixed(2)),
              p.status,
            ]),
        };

      case 'disbursement':
        return {
          headers: ['Loan ID', 'Customer', 'Category', 'Principal (BDT)', 'Interest (BDT)', 'Total Repayable (BDT)', 'Method', 'Status'],
          rows: data.loans.map((l) => [
            l.loanId,
            l.customerName,
            l.category,
            Number((l.principalPaisa / 100).toFixed(2)),
            Number((l.interestPaisa / 100).toFixed(2)),
            Number((l.totalRepaymentPaisa / 100).toFixed(2)),
            l.disbursementMethod,
            l.status,
          ]),
        };

      case 'overdue':
        return {
          headers: ['Installment ID', 'Loan ID', 'Installment #', 'Due Date', 'Due (BDT)', 'Paid (BDT)', 'Remaining (BDT)', 'Status'],
          rows: data.installments
            .filter((i) => i.dueDate < todayISO && i.status !== 'paid' && i.status !== 'waived')
            .map((i) => [
              i.id,
              i.loanId,
              i.installmentNumber,
              formatDateDDMMYYYY(i.dueDate),
              Number((i.duePaisa / 100).toFixed(2)),
              Number((i.paidPaisa / 100).toFixed(2)),
              Number((i.remainingPaisa / 100).toFixed(2)),
              'overdue',
            ]),
        };

      case 'defaulters':
        return {
          headers: ['Loan ID', 'Customer', 'Principal (BDT)', 'Remaining (BDT)', 'Status'],
          rows: data.loans
            .filter((l) => l.status === 'defaulted')
            .map((l) => [
              l.loanId,
              l.customerName,
              Number((l.principalPaisa / 100).toFixed(2)),
              Number((l.remainingPaisa / 100).toFixed(2)),
              l.status,
            ]),
        };

      case 'officer_performance': {
        const map = new Map<string, { name: string; count: number; totalPaisa: number }>();
        for (const p of data.payments) {
          if (p.status === 'verified' && p.collectedByUid) {
            const u = data.users.find((x) => x.uid === p.collectedByUid);
            const curr = map.get(p.collectedByUid) || { name: u?.fullName || p.collectedByUid, count: 0, totalPaisa: 0 };
            curr.count += 1;
            curr.totalPaisa += p.amountPaisa;
            map.set(p.collectedByUid, curr);
          }
        }
        return {
          headers: ['Officer UID', 'Officer Name', 'Receipts Count', 'Collected Total (BDT)'],
          rows: Array.from(map.entries()).map(([uid, v]) => [uid, v.name, v.count, Number((v.totalPaisa / 100).toFixed(2))]),
        };
      }

      case 'kyc_status':
        return {
          headers: ['UID', 'Customer Name', 'NID Number', 'Status', 'Reason/Notes'],
          rows: data.kycSubmissions.map((k) => [
            k.uid,
            k.customerName,
            k.nidNumber,
            k.status,
            k.rejectionReason || k.internalNotes || '—',
          ]),
        };

      case 'provider_breakdown': {
        const provs = ['bkash', 'nagad', 'rocket', 'cash', 'bank_transfer'] as const;
        return {
          headers: ['Provider', 'Verified Count', 'Verified Volume (BDT)', 'Pending Count'],
          rows: provs.map((prov) => {
            const ver = data.payments.filter((p) => p.provider === prov && p.status === 'verified');
            const pend = data.payments.filter((p) => p.provider === prov && p.status === 'pending_verification');
            return [
              prov.toUpperCase(),
              ver.length,
              Number((ver.reduce((s, p) => s + p.amountPaisa, 0) / 100).toFixed(2)),
              pend.length,
            ];
          }),
        };
      }

      case 'income_statement':
        return {
          headers: ['Record/Entry ID', 'Category', 'Source', 'Date', 'Amount (BDT)'],
          rows: [
            ...data.loans.map((l) => [
              l.loanId,
              'Loan Interest Collected',
              l.customerName,
              'Cumulative',
              Number((l.paidInterestPaisa / 100).toFixed(2)),
            ]),
            ...data.incomeRecords.map((r) => [
              r.recordId,
              r.category,
              r.description,
              formatDateDDMMYYYY(r.dateISO),
              Number((r.amountPaisa / 100).toFixed(2)),
            ]),
          ],
        };

      case 'expense_report':
        return {
          headers: ['Record ID', 'Category', 'Account', 'Date', 'Description', 'Amount (BDT)'],
          rows: data.expenseRecords.map((e) => [
            e.recordId,
            e.category,
            e.accountId,
            formatDateDDMMYYYY(e.dateISO),
            e.description,
            Number((e.amountPaisa / 100).toFixed(2)),
          ]),
        };

      case 'profit_loss': {
        const interestRev = data.loans.reduce((s, l) => s + l.paidInterestPaisa, 0);
        const otherInc = data.incomeRecords.reduce((s, r) => s + r.amountPaisa, 0);
        const opExp = data.expenseRecords.reduce((s, r) => s + r.amountPaisa, 0);
        const net = interestRev + otherInc - opExp;
        return {
          headers: ['Line Item', 'Amount (BDT)'],
          rows: [
            ['Interest Income Collected', Number((interestRev / 100).toFixed(2))],
            ['Other Fee / Capital Income', Number((otherInc / 100).toFixed(2))],
            ['Total Operating Expenses', Number((opExp / 100).toFixed(2))],
            ['Net Surplus / Profit', Number((net / 100).toFixed(2))],
          ],
        };
      }

      case 'cash_flow':
        return {
          headers: ['Account ID', 'Account Name', 'Type', 'Current Balance (BDT)'],
          rows: data.financialAccounts.map((a) => [
            a.accountId,
            a.name,
            a.type.toUpperCase(),
            Number((a.balancePaisa / 100).toFixed(2)),
          ]),
        };

      case 'branch_performance':
        return {
          headers: ['Branch Code', 'Branch Name', 'Loans Disbursed', 'Principal Portfolio (BDT)', 'Collected (BDT)'],
          rows: data.branches.map((b) => {
            const bLoans = data.loans.filter((l) => (l.branchId || 'HQ_DHAKA') === b.branchId);
            return [
              b.branchCode,
              b.name,
              bLoans.length,
              Number((bLoans.reduce((s, l) => s + l.principalPaisa, 0) / 100).toFixed(2)),
              Number((bLoans.reduce((s, l) => s + l.paidTotalPaisa, 0) / 100).toFixed(2)),
            ];
          }),
        };

      case 'portfolio_aging':
      case 'interest_summary':
        return {
          headers: ['Loan ID', 'Customer', 'Principal (BDT)', 'Interest Total (BDT)', 'Paid Principal', 'Paid Interest', 'Remaining Balance'],
          rows: data.loans.map((l) => [
            l.loanId,
            l.customerName,
            Number((l.principalPaisa / 100).toFixed(2)),
            Number((l.interestPaisa / 100).toFixed(2)),
            Number((l.paidPrincipalPaisa / 100).toFixed(2)),
            Number((l.paidInterestPaisa / 100).toFixed(2)),
            Number((l.remainingPaisa / 100).toFixed(2)),
          ]),
        };

      case 'customer_statement':
        return {
          headers: ['Customer Code', 'Name', 'Mobile', 'KYC Status', 'Active/Total Loans'],
          rows: data.users
            .filter((u) => u.role === 'customer')
            .map((u) => [
              u.customerCode || u.uid.slice(0, 8),
              u.fullName,
              u.mobile || '—',
              u.kycStatus,
              data.loans.filter((l) => l.customerUid === u.uid).length,
            ]),
        };

      case 'audit_activity':
        return {
          headers: ['Log ID', 'Actor Role', 'Action', 'Target', 'Details'],
          rows: data.auditLogs.map((a) => [a.logId, a.actorRole, a.action, `${a.targetCollection}/${a.targetId}`, a.details]),
        };

      case 'approved_pending':
        return {
          headers: ['Application ID', 'Customer', 'Category', 'Requested (BDT)', 'Approved (BDT)', 'Status'],
          rows: data.loanApplications.map((a) => [
            a.applicationId,
            a.customerName,
            a.category,
            Number((a.requestedAmountPaisa / 100).toFixed(2)),
            a.approvedAmountPaisa ? Number((a.approvedAmountPaisa / 100).toFixed(2)) : '—',
            a.status,
          ]),
        };
    }
  }, [reportId, data, todayISO]);

  const activeTitle = REPORT_TYPES.find((r) => r.id === reportId)?.label || 'Report';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'আর্থিক ও পরিচালনা রিপোর্ট (১৮টি রিপোর্ট)' : 'Financial & Operations Reports (18 Modules)'}
          </h2>
          <p className="text-xs text-slate-500">
            Generated dynamically from live Firestore records · UTF-8 CSV, Excel (.xls), and PDF Print ready
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCsv(`ecw_${reportId}_${todayISO}.csv`, tableData.headers, tableData.rows)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => downloadExcelXml(`ecw_${reportId}_${todayISO}.xls`, activeTitle, tableData.headers, tableData.rows)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Report Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 no-print">
        {REPORT_TYPES.map((rep) => (
          <button
            key={rep.id}
            type="button"
            onClick={() => setReportId(rep.id)}
            className={`text-left px-3 py-2 rounded-xl border text-[11px] font-medium transition-colors ${
              reportId === rep.id
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] text-slate-600 dark:text-slate-300 hover:border-blue-500/40'
            }`}
          >
            {rep.label}
          </button>
        ))}
      </div>

      <div id="ecw-print-root" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{activeTitle}</div>
            <div className="text-xs text-slate-500">
              {data.publicConfig.organizationNameBn} ({data.publicConfig.organizationNameEn}) · {formatDateDDMMYYYY(todayISO)}
            </div>
          </div>
          <div className="font-mono text-xs text-slate-500">{tableData.rows.length} rows</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                {tableData.headers.map((h) => (
                  <th key={h} className="py-3 px-4 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tableData.rows.length === 0 ? (
                <tr>
                  <td colSpan={tableData.headers.length} className="py-10 text-center text-slate-500">
                    No records available for {activeTitle}
                  </td>
                </tr>
              ) : (
                tableData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        {typeof cell === 'number' && tableData.headers[cIdx]?.includes('BDT')
                          ? formatBDT(Math.round(cell * 100))
                          : String(cell)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
