'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { Icon } from '@/components/Icon/Icon';
import type { DashboardRole } from '@/lib/dashboard-roles';
import { routes } from '@/lib/routes';

import styles from './Dashboard.module.css';

type Section = { heading: string | null; links: { label: string; href: string }[] };

/** The sidebar sections per role, following the Manual Book §1. */
function sectionsFor(role: DashboardRole): Section[] {
	const ringkasan: Section = {
		heading: null,
		links: [{ label: 'Ringkasan', href: routes.dashboard.home() }],
	};
	if (role === 'writer') {
		return [
			ringkasan,
			{
				heading: 'Tulisan saya',
				links: [
					{ label: 'Artikel saya', href: routes.dashboard.articles() },
					{ label: 'Tulis artikel', href: routes.dashboard.articleNew() },
					{ label: 'Revisi', href: routes.dashboard.revision() },
					{ label: 'Kalender redaksi', href: routes.dashboard.calendar() },
				],
			},
		];
	}
	if (role === 'cfp') {
		return [
			ringkasan,
			{
				heading: 'Tinjauan',
				links: [
					{ label: 'Antrean tinjauan', href: routes.dashboard.review() },
					{ label: 'Kalender redaksi', href: routes.dashboard.calendar() },
				],
			},
		];
	}
	return [
		ringkasan,
		{
			heading: 'Publikasi',
			links: [
				{ label: 'Antrean publikasi', href: routes.dashboard.publication() },
				{ label: 'Arsip artikel', href: routes.dashboard.archive() },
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
				{ label: 'Akun pengguna', href: routes.dashboard.users() },
			],
		},
	];
}

function isCurrent(pathname: string, href: string): boolean {
	const path = href.split('?')[0] ?? href;
	return path === routes.dashboard.home()
		? pathname === path
		: pathname === path || pathname.startsWith(`${path}/`);
}

function Links({ pathname, sections }: { pathname: string; sections: Section[] }) {
	return (
		<>
			{sections.map((section) => (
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
	/** The signed-in role, which decides the menu (the Manual Book §1). */
	role: DashboardRole;
};

/**
 * The dashboard's navigation. The role decides the menu.
 * From 1024 px a sidebar list; below that a "Menu" button opening a native
 * modal dialog with the same list, like the site's Menu sheet:
 * focus trap, Esc, inert background, and it closes on navigation (W7).
 */
export function DashboardNav({ mode, role }: DashboardNavProps) {
	const pathname = usePathname();
	const dialogRef = useRef<HTMLDialogElement>(null);
	const sections = sectionsFor(role);

	useEffect(() => {
		dialogRef.current?.close();
	}, [pathname]);

	if (mode === 'sidebar') {
		return (
			<nav aria-label="Dashboard" className={styles.sidebarNav}>
				<Links pathname={pathname} sections={sections} />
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
					<Links pathname={pathname} sections={sections} />
				</nav>
			</dialog>
		</div>
	);
}
