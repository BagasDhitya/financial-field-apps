'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import type { MenuLink } from '@/types';

import styles from './PrimaryNav.module.css';

export type PrimaryNavProps = {
	links: MenuLink[];
	/** The landmark's name; only the harness changes it, to keep landmarks unique. */
	label?: string;
};

/**
 * The brand row's links from 1280 px (REQ-NAV-001, ADR-0028): plain links,
 * the current page marked with `aria-current` and an FF-blue underline.
 */
export function PrimaryNav({ links, label = 'Utama' }: PrimaryNavProps) {
	const pathname = usePathname();
	return (
		<nav aria-label={label}>
			<ul className={styles.list}>
				{links.map((link) => (
					<li key={link.href}>
						<Link
							href={link.href}
							className={styles.link}
							aria-current={pathname === link.href ? 'page' : undefined}
						>
							{link.label}
						</Link>
					</li>
				))}
			</ul>
		</nav>
	);
}
