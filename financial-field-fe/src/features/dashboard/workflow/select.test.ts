import { describe, expect, it } from 'vitest';

import type { ReviewHistoryEntry, WorkflowArticle } from '@/lib/workflow/types';

import {
	addWorkingDays,
	countWords,
	isScheduleSoon,
	publicationCalendar,
	reviewDeadline,
	workingDaysBetween,
} from './select';

function history(entries: Partial<ReviewHistoryEntry>[]): ReviewHistoryEntry[] {
	return entries.map((e) => ({
		action: 'submitted',
		from_status: 'draft',
		to_status: 'pending_review',
		decision: null,
		comment: null,
		actor_role: 'writer',
		actor_name: 'W',
		actor_profile_id: null,
		occurred_at: '2026-01-01T00:00:00.000Z',
		...e,
	}));
}

function article(overrides: Partial<WorkflowArticle>): WorkflowArticle {
	return {
		documentId: 'a',
		title: 'A',
		slug: 'a',
		lead_text: null,
		source_reference: null,
		content: [],
		article_type: 'standard',
		review_status: 'approved',
		review_notes: null,
		review_history: [],
		author: null,
		reviewer: null,
		suggested_category: null,
		primary_category: null,
		categories: [],
		tags: [],
		seo_title: null,
		meta_description: null,
		page_type: 'non_seo_page',
		post_date: null,
		revision_date: null,
		latest_check_date: null,
		scheduled_at: null,
		related_articles: [],
		is_editorial_pick: false,
		is_main_banner: false,
		banner_title: null,
		banner_lead_text: null,
		banner_image: null,
		createdAt: '2026-01-01T00:00:00.000Z',
		updatedAt: '2026-01-01T00:00:00.000Z',
		...overrides,
	};
}

describe('working days', () => {
	it('adds working days skipping the weekend', () => {
		// Thursday 2026-01-01 + 3 working days = Tuesday 2026-01-06.
		expect(addWorkingDays(new Date('2026-01-01T00:00:00.000Z'), 3).toISOString()).toBe(
			'2026-01-06T00:00:00.000Z',
		);
	});

	it('counts working days between two dates', () => {
		expect(
			workingDaysBetween(
				new Date('2026-01-01T00:00:00.000Z'),
				new Date('2026-01-06T00:00:00.000Z'),
			),
		).toBe(3);
	});
});

describe('review deadline (3 working days)', () => {
	it('is "Sesuai batas" within the window', () => {
		const a = article({
			review_history: history([{ occurred_at: '2026-01-01T00:00:00.000Z' }]),
		});
		const result = reviewDeadline(a, new Date('2026-01-05T00:00:00.000Z'));
		expect(result.overdue).toBe(false);
		expect(result.label).toBe('Sesuai batas');
	});

	it('is "Terlambat n hari" past the window', () => {
		const a = article({
			review_history: history([{ occurred_at: '2026-01-01T00:00:00.000Z' }]),
		});
		const result = reviewDeadline(a, new Date('2026-01-08T00:00:00.000Z'));
		expect(result.overdue).toBe(true);
		expect(result.daysLate).toBeGreaterThan(0);
		expect(result.label).toContain('Terlambat');
	});

	it('uses the latest resubmission', () => {
		const a = article({
			review_history: history([
				{ action: 'submitted', occurred_at: '2026-01-01T00:00:00.000Z' },
				{ action: 'resubmitted', occurred_at: '2026-01-05T00:00:00.000Z' },
			]),
		});
		const result = reviewDeadline(a, new Date('2026-01-06T00:00:00.000Z'));
		expect(result.overdue).toBe(false);
	});
});

describe('schedule warning', () => {
	it('warns under seven days and not beyond', () => {
		const now = new Date('2026-01-01T00:00:00.000Z');
		expect(isScheduleSoon('2026-01-04T00:00:00.000Z', now)).toBe(true);
		expect(isScheduleSoon('2026-01-20T00:00:00.000Z', now)).toBe(false);
		expect(isScheduleSoon('2025-12-31T00:00:00.000Z', now)).toBe(false);
	});
});

describe('word count', () => {
	it('counts words across paragraph and heading blocks', () => {
		const content = [
			{ type: 'paragraph', children: [{ type: 'text', text: 'satu dua tiga' }] },
			{ type: 'heading', level: 1, children: [{ type: 'text', text: 'empat lima' }] },
		];
		expect(countWords(content)).toBe(5);
		expect(countWords([])).toBe(0);
	});
});

describe('publication calendar', () => {
	it('groups scheduled and published by date and lists approved-without-date as stock', () => {
		const { byDate, stock } = publicationCalendar([
			article({
				documentId: 's',
				review_status: 'scheduled',
				scheduled_at: '2026-02-10T02:00:00.000Z',
			}),
			article({
				documentId: 'p',
				review_status: 'published',
				post_date: '2026-02-10T02:00:00.000Z',
			}),
			article({ documentId: 'k', review_status: 'approved' }),
		]);
		expect(
			byDate
				.get('2026-02-10')
				?.map((a) => a.documentId)
				.sort(),
		).toEqual(['p', 's']);
		expect(stock.map((a) => a.documentId)).toEqual(['k']);
	});
});
