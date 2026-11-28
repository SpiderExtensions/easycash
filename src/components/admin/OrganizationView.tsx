import React, { useMemo, useState } from 'react';
import { Building2, Search, Shield, UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { createBranch, saveEmployee, updateUserRoleBySuperAdmin } from '../../services/firestoreService';
import type { AuditLog, Branch, CustomerProfile, EmployeeRecord, UserAccount, UserRole } from '../../types/models';
import { formatDateDDMMYYYY, generateUniqueRef } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const OrganizationView: React.FC<{
  mode: 'customers' | 'officers' | 'employees' | 'branches' | 'audit_logs';
  users: UserAccount[];
  customerProfiles: CustomerProfile[];
  employees: EmployeeRecord[];
  branches: Branch[];
  auditLogs: AuditLog[];
}> = ({ mode, users, customerProfiles, employees, branches, auditLogs }) => {
  const { userAccount } = useAuth();
  const isSuperAdmin = userAccount?.role === 'super_admin';

  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Branch form
  const [branchName, setBranchName] = useState('');
  const [branchCode, setBranchCode] = useState('');
  const [branchAddress, setBranchAddress] = useState('');

  // Employee form
  const [empName, setEmpName] = useState('');
  const [empMobile, setEmpMobile] = useState('');
  const [empDesignation, setEmpDesignation] = useState('Field Collection Officer');
  const [empRole, setEmpRole] = useState<'admin' | 'employee' | 'collection_officer'>('collection_officer');
  const [empBranchId, setEmpBranchId] = useState(branches[0]?.branchId || 'HQ_DHAKA');

  const profileMap = useMemo(() => {
    const m = new Map<string, CustomerProfile>();
    for (const p of customerProfiles) m.set(p.uid, p);
    return m;
  }, [customerProfiles]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        if (mode === 'customers') return u.role === 'customer';
        if (mode === 'officers') return true;
        return true;
      })
      .filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.mobile.toLowerCase().includes(q) ||
          (u.customerCode || '').toLowerCase().includes(q)
      );
  }, [users, mode, search]);

  const handleRoleChange = async (targetUid: string, newRole: Exclude<UserRole, 'super_admin'>) => {
    if (!userAccount || !isSuperAdmin) return;
    setBusy(true);
    setFeedback(null);
    try {
      await updateUserRoleBySuperAdmin({
        targetUid,
        newRole,
        actorUid: userAccount.uid,
      });
      setFeedback(`Updated user role to ${newRole}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Role update failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !branchName.trim() || !branchCode.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const branchId = generateUniqueRef('BR');
      await createBranch(
        {
          branchId,
          branchCode: branchCode.trim(),
          name: branchName.trim(),
          address: branchAddress.trim() || 'Dhaka, Bangladesh',
          active: true,
        },
        userAccount.uid
      );
      setBranchName('');
      setBranchCode('');
      setBranchAddress('');
      setFeedback('Branch created successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to create branch');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount || !empName.trim() || !empMobile.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const employeeId = generateUniqueRef('EMP');
      await saveEmployee(
        {
          employeeId,
          name: empName.trim(),
          mobile: empMobile.trim(),
          designation: empDesignation.trim(),
          role: empRole,
          branchId: empBranchId,
          joiningDate: new Date().toISOString().slice(0, 10),
          status: 'active',
        },
        userAccount.uid
      );
      setEmpName('');
      setEmpMobile('');
      setFeedback('Employee saved successfully.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to save employee');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-300">
          {feedback}
        </div>
      )}

      {(mode === 'customers' || mode === 'officers') && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {mode === 'customers' ? 'Customer Directory' : 'Staff, Collection Officers & Role Promotion'}
              </h2>
              <p className="text-xs text-slate-500">
                {mode === 'officers'
                  ? 'Super Admin controls role assignments (Admin, Employee, Collection Officer, Customer). Super Admin is permanent and cannot be transferred.'
                  : `${filteredUsers.length} registered customer accounts`}
              </p>
            </div>
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, code, mobile..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Name & Email</th>
                  <th className="py-3 px-4">Mobile / Location</th>
                  <th className="py-3 px-4">KYC Status</th>
                  <th className="py-3 px-4">Role</th>
                  {mode === 'officers' && isSuperAdmin && <th className="py-3 px-4 text-right">Assign Role</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredUsers.map((u) => {
                  const prof = profileMap.get(u.uid);
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-mono font-semibold">{u.customerCode || u.uid.slice(0, 8)}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{u.fullName}</div>
                        <div className="text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        <div>{u.mobile || prof?.mobile || '—'}</div>
                        {prof && <div className="font-sans text-slate-500">{prof.upazila}, {prof.district}</div>}
                      </td>
                      <td className="py-3 px-4"><StatusText status={u.kycStatus} /></td>
                      <td className="py-3 px-4 font-mono uppercase text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          {u.role === 'super_admin' && <Shield className="w-3 h-3 text-blue-500" />}
                          {u.role.replace(/_/g, ' ')}
                        </span>
                      </td>
                      {mode === 'officers' && isSuperAdmin && (
                        <td className="py-3 px-4 text-right">
                          {u.role === 'super_admin' ? (
                            <span className="text-[11px] text-slate-400">Permanent Super Admin</span>
                          ) : (
                            <select
                              disabled={busy}
                              value={u.role}
                              onChange={(e) =>
                                handleRoleChange(u.uid, e.target.value as Exclude<UserRole, 'super_admin'>)
                              }
                              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                            >
                              <option value="customer">Customer</option>
                              <option value="collection_officer">Collection Officer</option>
                              <option value="employee">Employee</option>
                              <option value="admin">Admin</option>
                            </select>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {mode === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isSuperAdmin && (
            <form
              onSubmit={handleSaveEmployee}
              className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <UserPlus className="w-4 h-4 text-blue-500" />
                <span>Add Employee / Staff Record</span>
              </div>
              <input
                type="text"
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <input
                type="text"
                value={empMobile}
                onChange={(e) => setEmpMobile(e.target.value)}
                placeholder="Mobile (017...)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
              />
              <input
                type="text"
                value={empDesignation}
                onChange={(e) => setEmpDesignation(e.target.value)}
                placeholder="Designation"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <select
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value as 'admin' | 'employee' | 'collection_officer')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                <option value="collection_officer">Collection Officer</option>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>
              <select
                value={empBranchId}
                onChange={(e) => setEmpBranchId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                {branches.map((b) => (
                  <option key={b.branchId} value={b.branchId}>{b.name}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                Save Employee
              </button>
            </form>
          )}

          <div className={`${isSuperAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
              Registered Staff & Employees ({employees.length})
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {employees.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No employee directory records yet</div>
              ) : (
                employees.map((e) => (
                  <div key={e.employeeId} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{e.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {e.designation} · {e.role.replace(/_/g, ' ')} · <span className="font-mono">{e.mobile}</span>
                      </div>
                    </div>
                    <StatusText status={e.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {mode === 'branches' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isSuperAdmin && (
            <form
              onSubmit={handleCreateBranch}
              className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Building2 className="w-4 h-4 text-blue-500" />
                <span>Add Branch Office</span>
              </div>
              <input
                type="text"
                value={branchCode}
                onChange={(e) => setBranchCode(e.target.value)}
                placeholder="Branch Code (e.g. KP-002)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
              />
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="Branch Name (e.g. Chattogram Branch)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <input
                type="text"
                value={branchAddress}
                onChange={(e) => setBranchAddress(e.target.value)}
                placeholder="Office Address"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                Create Branch
              </button>
            </form>
          )}

          <div className={`${isSuperAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] divide-y divide-slate-200 dark:divide-slate-800`}>
            {branches.map((b) => (
              <div key={b.branchId} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {b.name} <span className="font-mono text-slate-400">({b.branchCode})</span>
                  </div>
                  <div className="text-slate-500 mt-0.5">{b.address}</div>
                </div>
                <StatusText status={b.active ? 'active' : 'suspended'} />
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'audit_logs' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
            Immutable Security & Financial Audit Logs ({auditLogs.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Log ID</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Actor Role</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.logId}>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{log.logId}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-blue-600 dark:text-blue-400">{log.action}</td>
                    <td className="py-2.5 px-4 font-mono">{log.actorRole}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{log.targetCollection}/{log.targetId}</td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{log.details}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px]">{formatDateDDMMYYYY(log.createdAt as string)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
