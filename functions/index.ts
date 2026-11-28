import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

initializeApp();
const db = getFirestore();

function getDhakaDateISO(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/**
 * Scheduled hourly job in Asia/Dhaka checking upcoming due dates and overdue installments
 * and creating customer notifications + updating overdue statuses.
 */
export const scheduledInstallmentReminders = onSchedule(
  {
    schedule: 'every 60 minutes',
    timeZone: 'Asia/Dhaka',
  },
  async () => {
    const today = getDhakaDateISO(0);
    const tomorrow = getDhakaDateISO(1);

    const unpaidSnap = await db
      .collection('installments')
      .where('status', 'in', ['upcoming', 'due_today', 'partially_paid', 'rescheduled', 'overdue'])
      .limit(500)
      .get();

    const batch = db.batch();
    let updates = 0;

    for (const docSnap of unpaidSnap.docs) {
      const inst = docSnap.data();
      const dueDate = String(inst.dueDate || '');
      if (!dueDate) continue;

      if (dueDate < today && inst.status !== 'overdue') {
        batch.update(docSnap.ref, { status: 'overdue', updatedAt: FieldValue.serverTimestamp() });
        const notifId = `REM_OVR_${docSnap.id}_${today}`;
        batch.set(
          db.collection('notifications').doc(notifId),
          {
            id: notifId,
            recipientUid: inst.customerUid,
            title: `বকেয়া কিস্তির সতর্কতা / Overdue Installment #${inst.installmentNumber}`,
            body: `Loan ${inst.loanId} installment #${inst.installmentNumber} was due on ${dueDate}.`,
            category: 'overdue',
            read: false,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        updates++;
      } else if (dueDate === today && inst.status === 'upcoming') {
        batch.update(docSnap.ref, { status: 'due_today', updatedAt: FieldValue.serverTimestamp() });
        const notifId = `REM_DUE_${docSnap.id}_${today}`;
        batch.set(
          db.collection('notifications').doc(notifId),
          {
            id: notifId,
            recipientUid: inst.customerUid,
            title: `আজকের কিস্তি / Installment #${inst.installmentNumber} Due Today`,
            body: `Your installment #${inst.installmentNumber} for loan ${inst.loanId} is due today (${dueDate}).`,
            category: 'reminder',
            read: false,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        updates++;
      } else if (dueDate === tomorrow) {
        const notifId = `REM_PRE_${docSnap.id}_${tomorrow}`;
        batch.set(
          db.collection('notifications').doc(notifId),
          {
            id: notifId,
            recipientUid: inst.customerUid,
            title: `আগামীকালের কিস্তি / Upcoming Installment #${inst.installmentNumber}`,
            body: `Friendly reminder: installment #${inst.installmentNumber} for loan ${inst.loanId} is due tomorrow (${dueDate}).`,
            category: 'reminder',
            read: false,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        updates++;
      }
    }

    if (updates > 0) {
      await batch.commit();
    }
  }
);
