import { CmsError } from '@/lib/cms/client';
import { log } from '@/lib/log';
import { CALCULATORS, routes } from '@/lib/routes';
import type {
	ArticleSummary,
	CategoryNode,
	HeaderLink,
	MenuItem,
	MenuLink,
	ProductSection,
	SiteMenu,
	TopicGroup,
} from '@/types';

import { getArticlesInCategories } from './articles';
import { getCategoryTree } from './categories';
import { getComparisonSections, isComparisonEnabled } from './comparison';
import { getSiteNavigation } from './navigation';

/** How many of a topic's newest articles its panel lists (ADR-0028). */
export const TOPIC_LATEST_COUNT = 3;

export type MenuSources = {
	items: MenuItem[];
	tree: CategoryNode[];
	/** Null when comparison is off: its links and tools are left out (PRP-0002.p3 AC2). */
	comparison: { sections: ProductSection[] } | null;
	/** Each topic's newest articles, keyed by the topic's category slug. */
	latest: ReadonlyMap<string, ArticleSummary[]>;
};

function isInternal(url: string): boolean {
	return url.startsWith('/') && !url.startsWith('//');
}

function startsWithPath(url: string, base: string): boolean {
	return url === base || url.startsWith(`${base}/`);
}

/** Paths that exist only while comparison is on (PRP-0002.p3 AC2). */
function needsComparison(url: string): boolean {
	return (
		startsWithPath(url, routes.comparisonIndex()) ||
		startsWithPath(url, routes.providers()) ||
		startsWithPath(url, '/kalkulator')
	);
}

/**
 * A link of the brand row, or null when it can't be shown. The comparison
 * index is the highlighted one: menu_item has no highlight field (asked as
 * CMS-32 `is_highlighted`), so it is chosen by its URL.
 */
function linkFor(item: MenuItem, sources: MenuSources): HeaderLink | null {
	const label = item.label.trim();
	const url = item.url?.trim() ?? '';
	if (!label || !isInternal(url)) {
		return null;
	}
	if (needsComparison(url) && !sources.comparison) {
		return null;
	}
	const highlighted = url === routes.comparisonIndex();
	if (highlighted && sources.comparison?.sections.length === 0) {
		return null;
	}
	return { label, href: url, highlighted };
}

/**
 * The comparison sections for a topic (its own section and the sections
 * under it, in section order), then the calculators, when it has any.
 */
function toolsFor(slug: string, sources: MenuSources): MenuLink[] {
	const sections = sources.comparison?.sections ?? [];
	const own = sections.filter((section) => section.slug === slug);
	const children = sections.filter((section) => section.parentSlug === slug);
	const links = [...own, ...children].map((section) => ({
		label: `Bandingkan ${section.name}`,
		href: routes.comparisonSection(section.slug),
	}));
	return links.length > 0
		? [
				...links,
				...CALCULATORS.map((calculator) => ({
					label: `Kalkulator ${calculator.label}`,
					href: calculator.href,
				})),
			]
		: [];
}

/** A topic of the topic row from its category, or null when the category is unknown. */
function topicFor(item: MenuItem, sources: MenuSources): TopicGroup | null {
	const label = item.label.trim();
	const own = item.categories[0];
	const node = own ? sources.tree.find((candidate) => candidate.slug === own.slug) : undefined;
	if (!label || !node) {
		return null;
	}
	return {
		label,
		href: routes.category(node),
		subtopics: node.children.map((child) => ({
			label: child.name,
			href: routes.category(child),
		})),
		tools: toolsFor(node.slug, sources),
		latest: (sources.latest.get(node.slug) ?? []).map((article) => ({
			label: article.title,
			href: routes.article(article.slug),
		})),
	};
}

/** True for a topic-row item: categories and no URL (ADR-0028). */
function isTopicItem(item: MenuItem): boolean {
	return !item.url?.trim() && item.categories.length > 0;
}

/**
 * The header menu from the Site Navigation entries (ADR-0028, REQ-NAV-001),
 * in their order. An item with a URL is a link of the brand row; an item with
 * categories and no URL is a topic of the topic row, whose panel comes from
 * its category's tree, the comparison tools for it and its newest articles.
 * Items whose data is missing are left out. With no menu in the CMS, the
 * topic tree and Tentang Kami are the fallback.
 */
export function buildSiteMenu(sources: MenuSources): SiteMenu {
	const links = sources.items
		.filter((item) => !isTopicItem(item))
		.flatMap((item) => linkFor(item, sources) ?? []);
	const topics = sources.items
		.filter(isTopicItem)
		.flatMap((item) => topicFor(item, sources) ?? []);
	if (links.length > 0 || topics.length > 0) {
		return { links, topics };
	}
	return {
		links: [{ label: 'Tentang Kami', href: routes.about(), highlighted: false }],
		topics: sources.tree.flatMap(
			(node) => topicFor({ label: node.name, url: null, categories: [node] }, sources) ?? [],
		),
	};
}

/** The topic's slug and its children's: a topic's articles live in either. */
function topicSlugs(slug: string, tree: CategoryNode[]): string[] {
	const node = tree.find((candidate) => candidate.slug === slug);
	return node ? [node.slug, ...node.children.map((child) => child.slug)] : [slug];
}

/** One topic's newest articles; a CMS failure leaves the column out (W2). */
async function latestFor(slug: string, tree: CategoryNode[]): Promise<ArticleSummary[]> {
	try {
		const result = await getArticlesInCategories(topicSlugs(slug, tree), 1, TOPIC_LATEST_COUNT);
		return result.items;
	} catch (error) {
		if (error instanceof CmsError) {
			log.warn('content::getSiteMenu', `latest in ${slug}: CMS ${error.status}`);
			return [];
		}
		throw error;
	}
}

/** Loads what the menu needs and builds it; the site shell calls this once per render. */
export async function getSiteMenu(tree?: CategoryNode[]): Promise<SiteMenu> {
	const comparisonOn = isComparisonEnabled();
	const [navigation, categoryTree, sections] = await Promise.all([
		getSiteNavigation(),
		tree ? Promise.resolve(tree) : getCategoryTree(),
		comparisonOn ? getComparisonSections() : Promise.resolve([]),
	]);
	// Without a CMS menu the fallback shows every topic of the tree.
	const slugs =
		navigation.menuItems.length > 0
			? navigation.menuItems
					.filter(isTopicItem)
					.flatMap((item) => item.categories[0]?.slug ?? [])
			: categoryTree.map((node) => node.slug);
	const latest = new Map(
		await Promise.all(
			slugs.map(async (slug) => [slug, await latestFor(slug, categoryTree)] as const),
		),
	);
	return buildSiteMenu({
		items: navigation.menuItems,
		tree: categoryTree,
		comparison: comparisonOn ? { sections } : null,
		latest,
	});
}

/** The footer's tool links (REQ-CMP-014): every comparison section, providers, the calculator. */
export function comparisonFooterLinks(sections: ProductSection[]): MenuLink[] {
	const leaves = sections.filter((section) => section.children.length === 0);
	if (leaves.length === 0) {
		return [];
	}
	return [
		...leaves.map((section) => ({
			label: `Bandingkan ${section.name}`,
			href: routes.comparisonSection(section.slug),
		})),
		{ label: 'Penyedia', href: routes.providers() },
		...CALCULATORS.map((calculator) => ({
			label: `Kalkulator ${calculator.label}`,
			href: calculator.href,
		})),
	];
}
