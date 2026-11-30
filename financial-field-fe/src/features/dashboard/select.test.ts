import { describe, expect, it } from 'vitest';

import type { ArticleSummary } from '@/types';

import { ARTICLE_ACTIONS, permissionFor, roleOf } from './roles';
import {
	buildMonth,
	filterArticles,
	monthToShow,
	pageOf,
	parseArticleFilters,
	shiftMonth,
} from './select';

function article(overrides: Partial<ArticleSummary>): ArticleSummary {
	return {
		id: overrides.slug ?? 'a',
		slug: 'a',
		title: 'A',
		leadText: null,
		articleType: 'standard',
		featuredImage: null,
		video: null,
		primaryCategory: null,
		author: null,
		verified: false,
		publishedAt: '2026-11-10T03:00:00.000Z',
		...overrides,
	};
}

const pajakChild = {
	id: 'c',
	slug: 'pajak-pph21',
	name: 'PPh 21',
	parentSlug: 'pajak',
	parentName: 'Pajak',
};

describe('dashboard article filters (ADR-0027)', () => {
	it('reads the query string and ignores unknown values', () => {
		expect(
			parseArticleFilters({
				status: 'terbit',
				tipe: 'column',
				kategori: 'pajak',
				halaman: '2',
			}),
		).toEqual({ status: 'terbit', type: 'column', category: 'pajak', page: 2 });
		expect(parseArticleFilters({ status: 'x', tipe: 'y', halaman: '-4' })).toEqual({
			status: null,
			type: null,
			category: null,
			page: 1,
		});
	});

	it('filters by type, status and a topic with its sub-categories', () => {
		const list = [
			article({ slug: 'a', primaryCategory: pajakChild }),
			article({ slug: 'b', articleType: 'column' }),
			article({ slug: 'c', publishedAt: null }),
		];
		const base = { status: null, type: null, category: null, page: 1 } as const;
		expect(filterArticles(list, { ...base, category: 'pajak' }).map((a) => a.slug)).toEqual([
			'a',
		]);
		expect(filterArticles(list, { ...base, type: 'column' }).map((a) => a.slug)).toEqual(['b']);
		expect(filterArticles(list, { ...base, status: 'draf' }).map((a) => a.slug)).toEqual(['c']);
	});

	it('pages ten at a time and clamps a page past the end', () => {
		const items = Array.from({ length: 23 }, (_, index) => index);
		expect(pageOf(items, 3)).toEqual({ items: [20, 21, 22], page: 3, pageCount: 3, total: 23 });
		expect(pageOf(items, 9).page).toBe(3);
		expect(pageOf([], 1)).toEqual({ items: [], page: 1, pageCount: 1, total: 0 });
	});
});

describe('dashboard calendar', () => {
	it('lays a month out Monday first, by Jakarta date', () => {
		// 2026-11-01 is a Sunday: six padding cells before it.
		const weeks = buildMonth('2026-11', [
			// 30 Nov 20:00 UTC is 1 Dec in Jakarta: not in November.
			article({ slug: 'late', publishedAt: '2026-11-30T20:00:00.000Z' }),
			article({ slug: 'mid', publishedAt: '2026-11-10T03:00:00.000Z' }),
		]);
		expect(weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
		expect(weeks[0]?.[6]?.day).toBe('2026-11-01');
		const days = weeks.flat().filter((day) => day !== null);
		expect(days).toHaveLength(30);
		expect(days.find((day) => day.day === '2026-11-10')?.articles.map((a) => a.slug)).toEqual([
			'mid',
		]);
		expect(days.some((day) => day.articles.some((a) => a.slug === 'late'))).toBe(false);
		expect(weeks.every((week) => week.length === 7)).toBe(true);
	});

	it('picks the asked month, else the newest article, and moves across years', () => {
		const list = [article({ publishedAt: '2026-09-02T01:00:00.000Z' })];
		expect(monthToShow('2026-01', list, '2030-01')).toBe('2026-01');
		expect(monthToShow('2026-13', list, '2030-01')).toBe('2026-09');
		expect(monthToShow(undefined, [], '2030-01')).toBe('2030-01');
		expect(shiftMonth('2026-12', 1)).toBe('2027-01');
		expect(shiftMonth('2026-01', -1)).toBe('2025-12');
	});
});

describe('role preview (SPC-auth §3, ADR-0003)', () => {
	it('never lets Writer or Checker approve or publish', () => {
		for (const role of ['penulis', 'pemeriksa'] as const) {
			expect(permissionFor('Menyetujui', role)?.allowed).toBe(false);
			expect(permissionFor('Menerbitkan / membatalkan terbit', role)?.allowed).toBe(false);
		}
		expect(permissionFor('Menyetujui', 'admin')?.allowed).toBe(true);
		expect(permissionFor('Mencatat pemeriksaan fakta', 'admin')?.allowed).toBe(false);
	});

	it('ties every workflow action to a matrix row and defaults to Admin', () => {
		for (const action of ARTICLE_ACTIONS) {
			expect(permissionFor(action.row, 'admin')).not.toBeNull();
		}
		expect(roleOf('pemeriksa').key).toBe('pemeriksa');
		expect(roleOf('tamu').key).toBe('admin');
		expect(roleOf(undefined).key).toBe('admin');
	});
});
