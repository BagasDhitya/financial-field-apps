import { describe, expect, it } from 'vitest';

import { summary } from '@/components/__fixtures__/domain';

import { selectHomeStories } from './select';

const newest = Array.from({ length: 12 }, (_, index) =>
	summary({ id: `l${index}`, slug: `l${index}` }),
);

function idsOf(articles: { id: string }[]): string[] {
	return articles.map((article) => article.id);
}

describe('selectHomeStories (REQ-HOME-001/002, ADR-0028)', () => {
	it('falls back to the newest when nothing is featured', () => {
		const stories = selectHomeStories([], newest);
		expect(stories.lead?.id).toBe('l0');
		expect(stories.picks).toEqual([]);
		expect(idsOf(stories.latest)).toEqual(['l1', 'l2', 'l3', 'l4', 'l5', 'l6']);
		expect(idsOf(stories.popular)).toEqual(['l7', 'l8', 'l9']);
	});

	it('takes the lead and the picks from the featured list, then fills popular', () => {
		const f = (id: string) => summary({ id, slug: id });
		const stories = selectHomeStories([f('f0'), f('f1'), f('f2'), f('f3')], newest);
		expect(stories.lead?.id).toBe('f0');
		expect(idsOf(stories.picks)).toEqual(['f1', 'f2']);
		expect(idsOf(stories.latest)).toEqual(['l0', 'l1', 'l2', 'l3', 'l4', 'l5']);
		// The featured article left over first, then the next newest.
		expect(idsOf(stories.popular)).toEqual(['f3', 'l6', 'l7']);
	});

	it('never shows an article twice, and skips entries without a slug or title', () => {
		const broken = summary({ id: 'x', slug: '' });
		const stories = selectHomeStories([broken, newest[2]!, newest[0]!, newest[2]!], newest);
		expect(stories.lead?.id).toBe('l2');
		expect(idsOf(stories.picks)).toEqual(['l0']);
		const all = [stories.lead!, ...stories.picks, ...stories.latest, ...stories.popular];
		expect(new Set(idsOf(all)).size).toBe(all.length);
		expect(idsOf(all)).not.toContain('x');
	});

	it('leaves everything empty without articles', () => {
		expect(selectHomeStories([], [])).toEqual({
			lead: null,
			picks: [],
			latest: [],
			popular: [],
		});
	});
});
