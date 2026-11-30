import type { ArticleSummary, MenuPlacement, SiteNavigation } from '@/types';

import type { StrapiMenuItem, StrapiNavigation } from '../strapi-types';

import { mapCategorySummary } from './category';

function placementOf(value: string | null | undefined): MenuPlacement {
	return value === 'topic_panel' ? 'topic_panel' : 'top';
}

function subItemsOf(item: StrapiMenuItem) {
	return (item.sub_items ?? []).map((link) => ({
		label: link.label?.trim() ?? '',
		url: link.url?.trim() || null,
		category: link.category?.slug ? mapCategorySummary(link.category) : null,
	}));
}

/**
 * Header navigation. Featured articles are fetched separately and passed in.
 * Without CMS-34 an item has no placement (so `top`) and no sub-items.
 */
export function mapNavigation(
	entry: StrapiNavigation,
	featuredArticles: ArticleSummary[],
): SiteNavigation {
	return {
		menuItems: (entry.menu_item ?? []).map((item) => ({
			label: item.label ?? '',
			url: item.url ?? null,
			categories: (item.category_ref ?? [])
				.filter((category) => category.slug)
				.map(mapCategorySummary),
			placement: placementOf(item.placement),
			subItems: subItemsOf(item),
		})),
		featuredArticles,
	};
}
