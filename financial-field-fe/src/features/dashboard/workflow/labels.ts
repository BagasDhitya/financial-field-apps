import type { ReviewStatus } from '@/lib/workflow/types';

/** Indonesian labels for the CMS's review_status values (the Manual Book §3). */
export const STATUS_LABELS: Record<ReviewStatus, string> = {
	draft: 'Draf',
	pending_review: 'Menunggu tinjauan',
	in_review: 'Sedang ditinjau',
	revision_required: 'Perlu revisi',
	approved: 'Disetujui',
	scheduled: 'Terjadwal',
	published: 'Terbit',
	archived: 'Diarsipkan',
};

/** A tone per status, for the status badge's colour class. */
export const STATUS_TONE: Record<ReviewStatus, 'neutral' | 'progress' | 'warn' | 'good' | 'muted'> =
	{
		draft: 'neutral',
		pending_review: 'progress',
		in_review: 'progress',
		revision_required: 'warn',
		approved: 'good',
		scheduled: 'progress',
		published: 'good',
		archived: 'muted',
	};

/** Labels for the history actions shown in the activity log and tracking. */
export const ACTION_LABELS: Record<string, string> = {
	submitted: 'Diajukan',
	resubmitted: 'Diajukan ulang',
	review_started: 'Mulai ditinjau',
	sent_back: 'Dikembalikan',
	approved: 'Disetujui',
	scheduled: 'Dijadwalkan',
	published: 'Diterbitkan',
	archived: 'Diarsipkan',
};

/** The label for a status, falling back to the raw value. */
export function statusLabel(status: ReviewStatus | string): string {
	return STATUS_LABELS[status as ReviewStatus] ?? status;
}

/** The label for an action, falling back to the raw value. */
export function actionLabel(action: string): string {
	return ACTION_LABELS[action] ?? action;
}
