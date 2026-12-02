import Link from 'next/link';

import type { SiteMenu } from '@/types';

import { Container } from '../Container/Container';
import { Icon } from '../Icon/Icon';
import { MobileNav } from '../MobileNav/MobileNav';
import { PrimaryNav } from '../PrimaryNav/PrimaryNav';
import { TopicNav } from '../TopicNav/TopicNav';
import { Wordmark } from '../Wordmark/Wordmark';

import styles from './SiteHeader.module.css';

export type SiteHeaderProps = {
	/** The menu from Site Navigation (ADR-0028): the brand row's links and the topics. */
	menu: SiteMenu;
	/** Site Settings' tagline, under the wordmark from 640 px. */
	tagline: string;
};

/**
 * Two rows (ADR-0028, the reference site). The brand row: the wordmark and
 * tagline, the links from 1280 px, the highlighted link as a button, and the
 * Menu sheet below 1280 px. The topic row at every width: links that scroll
 * sideways below 768 px, panels from 768 px. No search at any width: removed
 * at the client's request (2026-11-18/19); /cari stays.
 */
export function SiteHeader({ menu, tagline }: SiteHeaderProps) {
	const cta = menu.links.find((link) => link.highlighted);
	const links = menu.links.filter((link) => !link.highlighted);
	return (
		<header className={styles.root}>
			<Container className={styles.bar}>
				<div className={styles.brand}>
					<Wordmark />
					{tagline ? <p className={styles.tagline}>{tagline}</p> : null}
				</div>
				{links.length > 0 ? (
					<div className={styles.primary}>
						<PrimaryNav links={links} />
					</div>
				) : null}
				<div className={styles.actions}>
					{cta ? (
						<Link href={cta.href} className={styles.cta}>
							{cta.label}
							<span className={styles.ctaIcon}>
								<Icon name="arrow-right" size={16} />
							</span>
						</Link>
					) : null}
					<div className={styles.mobile}>
						<MobileNav links={menu.links} topics={menu.topics} />
					</div>
				</div>
			</Container>
			{menu.topics.length > 0 ? <TopicNav topics={menu.topics} /> : null}
		</header>
	);
}
