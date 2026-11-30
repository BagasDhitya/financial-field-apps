'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { analytics } from '@/lib/analytics/events';
import { ABOUT_MENU, routes } from '@/lib/routes';
import type { MainMenuEntry } from '@/types';

import { Icon } from '../Icon/Icon';

import styles from './MobileNav.module.css';

export type MobileNavProps = {
	entries: MainMenuEntry[];
};

/** True when the menu already links the Tentang Kami page itself (the fallback menu does). */
function hasAboutEntry(entries: MainMenuEntry[]): boolean {
	const about = routes.about();
	return entries.some((entry) =>
		entry.kind === 'link'
			? entry.href === about
			: entry.kind === 'menu' && entry.footer?.href === about,
	);
}

/**
 * Below 1024 px (REQ-NAV-004, ADR-0022, ADR-0026): a native modal <dialog>
 * gives focus trapping, Esc to close and an inert background. The same entries
 * as the desktop row, as an exclusive accordion; Berita's groups nest inside
 * it. Then the trust links, since Tentang Kami left the menu. No search field:
 * removed at the client's request (2026-11-19); /cari stays.
 */
export function MobileNav({ entries }: MobileNavProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const pathname = usePathname();

	useEffect(() => {
		dialogRef.current?.close();
	}, [pathname]);

	function open() {
		dialogRef.current?.showModal();
		analytics.navOpen('mobile_sheet');
	}

	function close() {
		dialogRef.current?.close();
	}

	// The trust links end the sheet (REQ-NAV-004) unless the menu links Tentang Kami itself.
	const showTrust = !hasAboutEntry(entries);

	function renderEntry(entry: MainMenuEntry) {
		return (
			<li key={entry.label}>
				{entry.kind === 'link' ? (
					<Link
						href={entry.href}
						className={
							entry.highlighted
								? `${styles.summary} ${styles.highlight}`
								: styles.summary
						}
					>
						{entry.label}
					</Link>
				) : (
					<details name="ffid-menu" className={styles.entry}>
						<summary
							className={
								entry.highlighted
									? `${styles.summary} ${styles.highlight}`
									: styles.summary
							}
						>
							{entry.label}
						</summary>
						{entry.kind === 'topics' ? (
							<div className={styles.body}>
								<ul className={styles.topics}>
									{entry.columns.map((column) => (
										<li key={column.heading.href}>
											{column.links.length > 0 ? (
												<details name="ffid-topik" className={styles.topic}>
													<summary className={styles.topicSummary}>
														{column.heading.label}
													</summary>
													<ul className={styles.children}>
														<li>
															<Link href={column.heading.href}>
																Semua {column.heading.label}
															</Link>
														</li>
														{column.links.map((link) => (
															<li key={link.href}>
																<Link href={link.href}>
																	{link.label}
																</Link>
															</li>
														))}
													</ul>
												</details>
											) : (
												<Link
													href={column.heading.href}
													className={styles.topicSummary}
												>
													{column.heading.label}
												</Link>
											)}
										</li>
									))}
								</ul>
								<ul className={styles.views}>
									{entry.views.map((view) => (
										<li key={view.href}>
											<Link href={view.href}>{view.label}</Link>
										</li>
									))}
								</ul>
							</div>
						) : (
							<div className={styles.body}>
								{entry.groups.map((group, index) => (
									<div key={group.heading?.href ?? index}>
										{group.heading ? (
											<Link
												href={group.heading.href}
												className={styles.groupHeading}
											>
												{group.heading.label}
											</Link>
										) : null}
										<ul className={styles.children}>
											{group.links.map((link) => (
												<li key={link.href}>
													<Link href={link.href}>{link.label}</Link>
												</li>
											))}
										</ul>
									</div>
								))}
								{entry.footer ? (
									<Link href={entry.footer.href} className={styles.footer}>
										{entry.footer.label}
									</Link>
								) : null}
							</div>
						)}
					</details>
				)}
			</li>
		);
	}

	return (
		<div className={styles.root}>
			<button type="button" className={styles.trigger} onClick={open} aria-haspopup="dialog">
				<Icon name="menu" />
				<span>Menu</span>
			</button>
			<dialog ref={dialogRef} className={styles.sheet} aria-label="Menu" data-ffid-sheet="">
				<div className={styles.top}>
					<p className="type-label">Menu</p>
					<button type="button" className={styles.close} onClick={close}>
						<Icon name="close" title="Tutup menu" />
					</button>
				</div>
				<div className={styles.content}>
					<nav aria-label="Menu utama">
						<ul className={styles.entries}>{entries.map(renderEntry)}</ul>
						{showTrust ? (
							<>
								<p className={`type-label ${styles.section}`}>Tentang Kami</p>
								<ul className={styles.trust}>
									{ABOUT_MENU.map((link) => (
										<li key={link.href}>
											<Link href={link.href}>{link.label}</Link>
										</li>
									))}
								</ul>
							</>
						) : null}
					</nav>
				</div>
			</dialog>
		</div>
	);
}
