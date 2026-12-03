import Link from 'next/link';

import { ABOUT_MENU } from '@/lib/routes';
import type { SiteSettings } from '@/types';

import { ConsentSettingsButton } from '../ConsentBanner/ConsentBanner';
import { Container } from '../Container/Container';
import { Wordmark } from '../Wordmark/Wordmark';

import styles from './SiteFooter.module.css';

export type SiteFooterProps = {
	settings: SiteSettings;
	showConsentSettings: boolean;
	year: number;
};

/**
 * FF navy footer: the wordmark and tagline, then only the client's Menus
 * sheet column "Footer" (owner, 2026-12-03: "the footer only has those
 * options"), and the copyright line. Topics, tools and social links are not
 * in the footer (REQ-NAV-005).
 */
export function SiteFooter({ settings, showConsentSettings, year }: SiteFooterProps) {
	return (
		<footer className={styles.root}>
			<Container className={styles.grid}>
				<div className={styles.brand}>
					<Wordmark variant="stacked" tone="paper" />
					<p className={styles.tagline}>{settings.tagline}</p>
				</div>
				<nav aria-label="Footer" className={styles.column}>
					<p className={`type-label ${styles.heading}`}>Tentang</p>
					<ul className={styles.list}>
						{ABOUT_MENU.map((link) => (
							<li key={link.href}>
								<Link href={link.href}>{link.label}</Link>
							</li>
						))}
					</ul>
				</nav>
			</Container>
			<Container className={styles.bottom}>
				<p>© {year} Financial Field Indonesia</p>
				{showConsentSettings ? <ConsentSettingsButton /> : null}
			</Container>
		</footer>
	);
}
