import type { ArticleSummary } from './article';
import type { CategorySummary } from './category';

/** One `navigation.menu-item`: a label, a URL, and the categories it refers to. */
export type MenuItem = {
	label: string;
	url: string | null;
	categories: CategorySummary[];
};

export type SiteNavigation = {
	menuItems: MenuItem[];
	featuredArticles: ArticleSummary[];
};

export type MenuLink = { label: string; href: string };

/**
 * A link of the brand row (ADR-0028). `highlighted` draws it as the filled
 * button at the end of the row (Bandingkan, the client's request).
 */
export type HeaderLink = MenuLink & { highlighted: boolean };

/**
 * One topic of the topic row and the panel it opens (ADR-0028): the topic's
 * own page, then up to three columns, each shown only when it has links.
 */
export type TopicGroup = {
	label: string;
	href: string;
	/** The topic's sub-categories ("Subtopik"). */
	subtopics: MenuLink[];
	/** Comparison sections and calculators for the topic ("Alat"); empty while comparison is off. */
	tools: MenuLink[];
	/** The topic's newest articles ("Terbaru di …"). */
	latest: MenuLink[];
};

/** The header menu (ADR-0028), built from Site Navigation by lib/content/menu.ts. */
export type SiteMenu = { links: HeaderLink[]; topics: TopicGroup[] };
