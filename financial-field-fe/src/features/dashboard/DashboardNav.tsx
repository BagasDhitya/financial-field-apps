'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { Icon } from '@/components/Icon/Icon';
import { routes } from '@/lib/routes';

import styles from './Dashboard.module.css';

/** The sidebar sections, as the prototype groups them (REF-ffid-prototype). */
const SECTIONS: { heading: string | null; links: { label: string; href: string }[] }[] = [
	{ heading: null, links: [{ label: 'Ringkasan', href: routes.dashboard.home() }] },
	{
		heading: 'Redaksi & CMS',
		links: [
			{ label: 'Artikel', href: routes.dashboard.articles() },
			{ label: 'Kalender redaksi', href: routes.dashboard.calendar() },
		],
	},
	{
		heading: 'Sales & Leads',
		links: [
			{ label: 'Leads', href: routes.dashboard.leads() },
			{ label: 'Katalog produk', href: routes.dashboard.catalogue() },
		],
	},
	{
		heading: 'Monetisasi & Sistem',
		links: [
			{ label: 'Slot iklan', href: routes.dashboard.ads() },
			{ label: 'Pengguna & peran', href: routes.dashboard.users() },
		],
	},
];

function isCurrent(pathname: string, href: string): boolean {
	return href === routes.dashboard.home()
		? pathname === href
		: pathname === href || pathname.startsWith(`${href}/`);
}

function Links({ pathname }: { pathname: string }) {
	return (
		<>
			{SECTIONS.map((section) => (
				<div key={section.heading ?? 'utama'} className={styles.navSection}>
					{section.heading ? (
						<p className={`type-label ${styles.navHeading}`}>{section.heading}</p>
					) : null}
					<ul className={styles.navList}>
						{section.links.map((link) => (
							<li key={link.href}>
								<Link
									href={link.href}
									className={styles.navLink}
									aria-current={
										isCurrent(pathname, link.href) ? 'page' : undefined
									}
								>
									{link.label}
								</Link>
							</li>
						))}
					</ul>
				</div>
			))}
		</>
	);
}

export type DashboardNavProps = {
	/** `sidebar`: the list from 1024 px. `sheet`: the Menu button and its dialog below that. */
	mode: 'sidebar' | 'sheet';
};

/**
 * The dashboard's navigation (ADR-0027). From 1024 px a sidebar list; below
 * that a "Menu" button opening a native modal dialog with the same list, like
 * the site's Menu sheet (REQ-NAV-004): focus trap, Esc, inert background, and
 * it closes on navigation (W7).
 */
export function DashboardNav({ mode }: DashboardNavProps) {
	const pathname = usePathname();
	const dialogRef = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		dialogRef.current?.close();
	}, [pathname]);

	if (mode === 'sidebar') {
		return (
			<nav aria-label="Dashboard" className={styles.sidebarNav}>
				<Links pathname={pathname} />
			</nav>
		);
	}

	return (
		<div className={styles.sheetRoot}>
			<button
				type="button"
				className={styles.sheetTrigger}
				onClick={() => dialogRef.current?.showModal()}
				aria-haspopup="dialog"
			>
				<Icon name="menu" />
				<span>Menu</span>
			</button>
			<dialog ref={dialogRef} className={styles.sheet} aria-label="Menu dashboard">
				<div className={styles.sheetTop}>
					<p className="type-label">Menu dashboard</p>
					<button
						type="button"
						className={styles.sheetClose}
						onClick={() => dialogRef.current?.close()}
					>
						<Icon name="close" title="Tutup menu" />
					</button>
				</div>
				<nav aria-label="Dashboard" className={styles.sheetNav}>
					<Links pathname={pathname} />
				</nav>
			</dialog>
		</div>
	);
}
