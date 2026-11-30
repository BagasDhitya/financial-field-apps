import Link from 'next/link';
import type { ReactNode } from 'react';

import { formatNumber } from '@/lib/format';

import styles from './Dashboard.module.css';

export type PageHeadProps = {
	title: string;
	lead?: string;
	/** A link back up, e.g. to the list a detail page belongs to. */
	back?: { label: string; href: string };
};

/** A dashboard page's title block (ADR-0027). */
export function PageHead({ title, lead, back }: PageHeadProps) {
	return (
		<div className={styles.head}>
			{back ? (
				<Link href={back.href} className={styles.crumb}>
					← {back.label}
				</Link>
			) : null}
			<h1 className={styles.title}>{title}</h1>
			{lead ? <p className={styles.lead}>{lead}</p> : null}
		</div>
	);
}

export type Stat = { label: string; value: number; note?: string };

/** Counts derived from the local data, never invented (ADR-0027). */
export function Stats({ items, label }: { items: Stat[]; label: string }) {
	return (
		<ul className={styles.stats} aria-label={label}>
			{items.map((item) => (
				<li key={item.label} className={styles.stat}>
					<span className={styles.statLabel}>{item.label}</span>
					<span className={styles.statValue}>{formatNumber(item.value)}</span>
					{item.note ? <span className={styles.statNote}>{item.note}</span> : null}
				</li>
			))}
		</ul>
	);
}

export type PanelProps = {
	title: string;
	/** A link at the panel's head, e.g. "Semua artikel". */
	link?: { label: string; href: string };
	children: ReactNode;
};

/** A titled block on a dashboard page. */
export function Panel({ title, link, children }: PanelProps) {
	return (
		<section className={styles.panel} aria-label={title}>
			<div className={styles.panelHead}>
				<h2 className={styles.panelTitle}>{title}</h2>
				{link ? (
					<Link href={link.href} className={styles.panelLink}>
						{link.label}
					</Link>
				) : null}
			</div>
			{children}
		</section>
	);
}

/**
 * What a part would show once its source exists, and why it shows nothing
 * yet: an integration that is not connected (GA4, the ad server, leads).
 */
export function Unconnected({ title, children }: { title: string; children: ReactNode }) {
	return (
		<div className={styles.unconnected} role="note">
			<p className={styles.unconnectedTitle}>{title}</p>
			<p className={styles.unconnectedText}>{children}</p>
		</div>
	);
}
