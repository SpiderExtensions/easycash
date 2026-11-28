import React, { useMemo, useState } from 'react';
import { MessageSquarePlus, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { createSupportTicket, updateSupportTicket } from '../../services/firestoreService';
import type { SupportTicket } from '../../types/models';
import { formatDateDDMMYYYY } from '../../utils/finance';
import { StatusText } from '../common/StatusText';

export const SupportCenterView: React.FC<{
  tickets: SupportTicket[];
}> = ({ tickets }) => {
  const { userAccount } = useAuth();
  const { lang } = useI18n();
  const isStaff =
    userAccount?.role === 'super_admin' ||
    userAccount?.role === 'admin' ||
    userAccount?.role === 'employee' ||
    userAccount?.role === 'collection_officer';

  const [category, setCategory] = useState<SupportTicket['category']>('question');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(tickets[0]?.ticketId || '');
  const [replyText, setReplyText] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const activeTicket = useMemo(
    () => filteredTickets.find((t) => t.ticketId === selectedId) || filteredTickets[0] || null,
    [filteredTickets, selectedId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAccount) return;
    if (!subject.trim() || !message.trim()) {
      setError(lang === 'bn' ? 'বিষয় এবং বিস্তারিত বার্তা লিখুন।' : 'Please enter subject and message.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createSupportTicket({
        customerUid: userAccount.uid,
        customerName: userAccount.fullName,
        category,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject('');
      setMessage('');
      setSelectedId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyOrUpdate = async (nextStatus?: SupportTicket['status']) => {
    if (!activeTicket || !userAccount) return;
    setBusy(true);
    setError(null);
    try {
      await updateSupportTicket({
        ticketId: activeTicket.ticketId,
        status: nextStatus || activeTicket.status,
        internalNotes: isStaff ? internalNotes || activeTicket.internalNotes : undefined,
        existingReplies: activeTicket.replies || [],
        reply: replyText.trim()
          ? {
              senderUid: userAccount.uid,
              senderName: userAccount.fullName,
              senderRole: userAccount.role,
              message: replyText.trim(),
              timestampISO: new Date().toISOString(),
            }
          : undefined,
      });
      setReplyText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ticket');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'bn' ? 'সাপোর্ট ও সহায়তা কেন্দ্র' : 'Support & Ticket Center'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isStaff
              ? lang === 'bn'
                ? 'গ্রাহকদের অভিযোগ, প্রশ্ন ও পেমেন্ট সমস্যার উত্তর দিন'
                : 'Respond to customer inquiries, complaints, and payment issues'
              : lang === 'bn'
                ? 'যেকোনো প্রশ্ন বা পেমেন্ট সহায়তার জন্য টিকিট খুলুন'
                : 'Open a support ticket for questions, complaints, or payment help'}
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        >
          <option value="all">{lang === 'bn' ? 'সকল অবস্থা' : 'All Statuses'}</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: New ticket form (for customers) + Ticket List */}
        <div className="lg:col-span-5 space-y-4">
          {!isStaff && (
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <MessageSquarePlus className="w-4 h-4 text-blue-500" />
                <span>{lang === 'bn' ? 'নতুন সাপোর্ট টিকিট' : 'Create Support Ticket'}</span>
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                <option value="question">{lang === 'bn' ? 'সাধারণ প্রশ্ন' : 'General Question'}</option>
                <option value="payment_issue">{lang === 'bn' ? 'পেমেন্ট সংক্রান্ত সমস্যা' : 'Payment Issue'}</option>
                <option value="assistance">{lang === 'bn' ? 'ঋণ/KYC সহায়তা' : 'Loan / KYC Assistance'}</option>
                <option value="complaint">{lang === 'bn' ? 'অভিযোগ' : 'Complaint'}</option>
              </select>

              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={lang === 'bn' ? 'বিষয় লিখুন' : 'Subject'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />

              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={lang === 'bn' ? 'বিস্তারিত বিবরণ লিখুন...' : 'Describe your question or issue...'}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {busy ? 'Submitting...' : lang === 'bn' ? 'টিকিট পাঠান' : 'Submit Ticket'}
              </button>
            </form>
          )}

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {lang === 'bn' ? `টিকিট তালিকা (${filteredTickets.length})` : `Tickets (${filteredTickets.length})`}
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
              {filteredTickets.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'কোনো টিকিট পাওয়া যায়নি' : 'No tickets found'}
                </div>
              ) : (
                filteredTickets.map((t) => (
                  <button
                    key={t.ticketId}
                    type="button"
                    onClick={() => {
                      setSelectedId(t.ticketId);
                      setInternalNotes(t.internalNotes || '');
                    }}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-colors ${
                      activeTicket?.ticketId === t.ticketId ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500">{t.ticketId}</span>
                      <StatusText status={t.status} />
                    </div>
                    <div className="font-semibold text-xs text-slate-900 dark:text-white mt-1 truncate">
                      {t.subject}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex justify-between">
                      <span>{t.customerName}</span>
                      <span>{t.category.replace(/_/g, ' ')}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Conversation Detail */}
        <div className="lg:col-span-7">
          {activeTicket ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-xs text-slate-500">{activeTicket.ticketId} · {activeTicket.category}</div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">{activeTicket.subject}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {activeTicket.customerName} · {formatDateDDMMYYYY(activeTicket.createdAt as string)}
                  </div>
                </div>
                <StatusText status={activeTicket.status} />
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                {activeTicket.message}
              </div>

              {/* Replies */}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {(activeTicket.replies || []).map((rep, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 text-xs border ${
                      rep.senderRole === 'customer'
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        : 'border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {rep.senderName} ({rep.senderRole.replace(/_/g, ' ')})
                      </span>
                      <span className="font-mono">{formatDateDDMMYYYY(rep.timestampISO)}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{rep.message}</p>
                  </div>
                ))}
              </div>

              {isStaff && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Internal Staff Notes (Visible to staff only)
                  </label>
                  <input
                    type="text"
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder={activeTicket.internalNotes || 'Add internal follow-up note...'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={lang === 'bn' ? 'উত্তর লিখুন...' : 'Write a reply...'}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleReplyOrUpdate(isStaff && activeTicket.status === 'open' ? 'in_progress' : undefined)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 whitespace-nowrap disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'উত্তর পাঠান' : 'Send Reply'}</span>
                </button>
                {isStaff && activeTicket.status !== 'resolved' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleReplyOrUpdate('resolved')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap disabled:opacity-50"
                  >
                    {lang === 'bn' ? 'সমাধান চিহ্নিত করুন' : 'Mark Resolved'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-12 text-center text-xs text-slate-500">
              {lang === 'bn' ? 'বিস্তারিত দেখতে বাম দিক থেকে একটি টিকিট নির্বাচন করুন' : 'Select a ticket from the list to view conversation'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
