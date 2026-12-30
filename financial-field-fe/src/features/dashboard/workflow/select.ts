import type { ReviewHistoryEntry, WorkflowArticle } from '@/lib/workflow/types';

/**
 * Pure helpers for the workflow screens: the review
 * deadline in working days (Manual Book §2), the homepage-placement warning
 * under seven days, the editorial calendar's grouping and "Stock", and the
 * word count. Kept here so the views stay declarative and these rules are
 * unit-tested.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** True for Saturday or Sunday in the server's locale (WIB in production). */
function isWeekend(date: Date): boolean {
	const day = date.getUTCDay();
	return day === 0 || day === 6;
}

/** `n` working days (Monday–Friday) after the date, counting only weekdays. */
export function addWorkingDays(from: Date, n: number): Date {
	const date = new Date(from.getTime());
	let added = 0;
	while (added < n) {
		date.setUTCDate(date.getUTCDate() + 1);
		if (!isWeekend(date)) {
			added += 1;
		}
	}
	return date;
}

/** Working days from `from` up to `to` (0 when `to` is not after `from`). */
export function workingDaysBetween(from: Date, to: Date): number {
	if (to <= from) {
		return 0;
	}
	const cursor = new Date(from.getTime());
	let count = 0;
	while (cursor < to) {
		cursor.setUTCDate(cursor.getUTCDate() + 1);
		if (!isWeekend(cursor)) {
			count += 1;
		}
	}
	return count;
}

/** The time an article was last submitted for review, from its history. */
export function submittedAt(
	article: Pick<WorkflowArticle, 'review_history' | 'createdAt'>,
): string | null {
	const entry = [...article.review_history]
		.reverse()
		.find((e: ReviewHistoryEntry) => e.action === 'submitted' || e.action === 'resubmitted');
	return entry?.occurred_at ?? null;
}

export type ReviewDeadline = {
	/** The deadline ISO, three working days after submission; null when not submitted. */
	deadline: string | null;
	/** True when now is past the deadline. */
	overdue: boolean;
	/** Working days late (0 when not overdue). */
	daysLate: number;
	/** The Manual Book's label: "Terlambat n hari" or "Sesuai batas". */
	label: string;
};

/** The 3-working-day review deadline for an article and its overdue state (Manual Book §2). */
export function reviewDeadline(
	article: Pick<WorkflowArticle, 'review_history' | 'createdAt'>,
	now: Date = new Date(),
): ReviewDeadline {
	const submitted = submittedAt(article);
	if (!submitted) {
		return { deadline: null, overdue: false, daysLate: 0, label: 'Belum diajukan' };
	}
	const deadline = addWorkingDays(new Date(submitted), 3);
	if (now <= deadline) {
		return {
			deadline: deadline.toISOString(),
			overdue: false,
			daysLate: 0,
			label: 'Sesuai batas',
		};
	}
	const daysLate = workingDaysBetween(deadline, now);
	return {
		deadline: deadline.toISOString(),
		overdue: true,
		daysLate,
		label: `Terlambat ${daysLate} hari`,
	};
}

/** True when a scheduled time is under seven days away (Manual Book §6 warning, not a lock). */
export function isScheduleSoon(scheduledAtIso: string, now: Date = new Date()): boolean {
	const when = Date.parse(scheduledAtIso);
	if (Number.isNaN(when)) {
		return false;
	}
	const diff = when - now.getTime();
	return diff > 0 && diff < 7 * DAY_MS;
}

/** Words in a Strapi Blocks body (mirrors the CMS's countWords). */
export function countWords(content: readonly Record<string, unknown>[] | undefined): number {
	if (!Array.isArray(content)) {
		return 0;
	}
	const text = extractText(content).replace(/\s+/g, ' ').trim();
	return text ? text.split(' ').filter(Boolean).length : 0;
}

function extractText(node: unknown): string {
	if (!node) {
		return '';
	}
	if (typeof node === 'string') {
		return node;
	}
	if (Array.isArray(node)) {
		return node.map(extractText).filter(Boolean).join(' ');
	}
	if (typeof node === 'object') {
		const rec = node as Record<string, unknown>;
		const parts: string[] = [];
		if (typeof rec.text === 'string') {
			parts.push(rec.text);
		}
		if (Array.isArray(rec.children)) {
			parts.push(extractText(rec.children));
		}
		return parts.filter(Boolean).join(' ');
	}
	return '';
}

export type CalendarDay = { date: string; articles: WorkflowArticle[] };

/** The date (YYYY-MM-DD) an article is placed on the admin calendar. */
function calendarDate(article: WorkflowArticle): string | null {
	const when = article.scheduled_at ?? article.post_date;
	return when ? when.slice(0, 10) || null : null;
}

/**
 * The admin calendar: scheduled and published articles by day, plus the
 * "Stock" of approved articles with no date (Manual Book §5, §6). Dates are
 * the YYYY-MM-DD of scheduled_at or post_date.
 */
export function publicationCalendar(articles: WorkflowArticle[]): {
	byDate: Map<string, WorkflowArticle[]>;
	stock: WorkflowArticle[];
} {
	const byDate = new Map<string, WorkflowArticle[]>();
	const stock: WorkflowArticle[] = [];
	for (const article of articles) {
		if (article.review_status === 'approved' && !article.scheduled_at && !article.post_date) {
			stock.push(article);
			continue;
		}
		if (article.review_status === 'scheduled' || article.review_status === 'published') {
			const date = calendarDate(article);
			if (date) {
				const list = byDate.get(date) ?? [];
				list.push(article);
				byDate.set(date, list);
			}
		}
	}
	return { byDate, stock };
}
