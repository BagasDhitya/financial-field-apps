import type { ArticleSummary } from './article';
import type { CategorySummary } from './category';

/**
 * Where a menu item shows (planned CMS-34, ADR-0026): `top` is an entry of the
 * menu row; `topic_panel` is a group inside the topic panel (Berita), with its
 * own links.
 */
export type MenuPlacement = 'top' | 'topic_panel';

/** One link of a topic-panel group (planned CMS-34 `navigation.menu-link`). */
export type MenuSubItem = {
	label: string;
	url: string | null;
	category: CategorySummary | null;
};

/** One `navigation.menu-item`: a label, a URL, and the categories it refers to. */
export type MenuItem = {
	label: string;
	url: string | null;
	categories: CategorySummary[];
	/** `top` when the CMS has no placement yet (CMS-34). */
	placement: MenuPlacement;
	/** Empty when the CMS has no sub-items yet (CMS-34). */
	subItems: MenuSubItem[];
};

export type SiteNavigation = {
	menuItems: MenuItem[];
	featuredArticles: ArticleSummary[];
};

export type MenuLink = { label: string; href: string };

/** A block of links in a dropdown, with an optional heading (a comparison group, CMS-28). */
export type MenuGroup = { heading: MenuLink | null; links: MenuLink[] };

/** One column of the topic panel: a group's own page, then its links (ADR-0026). */
export type MenuColumn = { heading: MenuLink; links: MenuLink[] };

/**
 * One entry of the header menu (ADR-0022): the topic panel (Berita), a
 * dropdown, or a plain link. Built from Site Navigation by lib/content/menu.ts.
 * `highlighted` draws the entry as a filled button (the client's request for
 * Bandingkan, SPC-ui-design-system MainNav).
 */
export type MainMenuEntry = { highlighted?: boolean } & (
	| { kind: 'topics'; label: string; columns: MenuColumn[]; views: MenuLink[] }
	| { kind: 'menu'; label: string; groups: MenuGroup[]; footer: MenuLink | null }
	| { kind: 'link'; label: string; href: string }
);
