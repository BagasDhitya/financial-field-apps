'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type MouseEvent, useEffect, useId, useRef } from 'react';

import { analytics } from '@/lib/analytics/events';
import type { HeaderLink, TopicGroup } from '@/types';

import { Icon } from '../Icon/Icon';

import styles from './MobileNav.module.css';

export type MobileNavProps = {
	links: HeaderLink[];
	topics: TopicGroup[];
};

/**
 * Below 1280 px (REQ-NAV-004, ADR-0028): a sheet from the right. A native
 * modal <dialog> gives focus trapping, Esc to close and an inert background.
 * The brand row's links first (the highlighted one filled), then "Topik":
 * each topic with sub-topics is an exclusive disclosure listing "Semua
 * <topic>" and its sub-topics; a topic without them is a link. A route change
 * or a followed link closes the sheet. No search field: removed at the
 * client's request (2026-11-19); /cari stays.
 */
export function MobileNav({ links, topics }: MobileNavProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const pathname = usePathname();
	const titleId = useId();
	const descriptionId = useId();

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

	// A link to the page already shown changes no route, so close on any followed link.
	function onNavClick(event: MouseEvent<HTMLElement>) {
		if ((event.target as Element).closest('a')) {
			close();
		}
	}

	// A click on the backdrop lands on the dialog itself: close, as the reference sheet does.
	function onDialogClick(event: MouseEvent<HTMLDialogElement>) {
		if (event.target === event.currentTarget) {
			close();
		}
	}

	return (
		<>
			<button type="button" className={styles.trigger} onClick={open} aria-haspopup="dialog">
				<Icon name="menu" />
				Menu
			</button>
			<dialog
				ref={dialogRef}
				className={styles.sheet}
				aria-labelledby={titleId}
				aria-describedby={descriptionId}
				onClick={onDialogClick}
				data-ffid-sheet=""
			>
				<div className={styles.panel}>
					<div className={styles.top}>
						<h2 id={titleId} className={`type-label ${styles.title}`}>
							Menu
						</h2>
						<p id={descriptionId} className="visually-hidden">
							Navigasi utama Financial Field Indonesia
						</p>
						<button type="button" className={styles.close} onClick={close}>
							<Icon name="close" title="Tutup menu" />
						</button>
					</div>
					<nav aria-label="Menu utama" className={styles.nav} onClick={onNavClick}>
						<ul className={styles.list}>
							{links.map((link) => (
								<li key={link.href}>
									<Link
										href={link.href}
										className={
											link.highlighted
												? `${styles.row} ${styles.highlight}`
												: styles.row
										}
									>
										{link.label}
									</Link>
								</li>
							))}
						</ul>
						{topics.length > 0 ? (
							<>
								<p className={`type-label ${styles.section}`}>Topik</p>
								<ul className={styles.list}>
									{topics.map((topic) => (
										<li key={topic.href}>
											{topic.subtopics.length > 0 ? (
												<details name="ffid-topik" className={styles.topic}>
													<summary className={styles.row}>
														{topic.label}
														<span className={styles.chevron}>
															<Icon name="chevron-down" />
														</span>
													</summary>
													<ul className={styles.children}>
														<li>
															<Link href={topic.href}>
																Semua {topic.label}
															</Link>
														</li>
														{topic.subtopics.map((link) => (
															<li key={link.href}>
																<Link href={link.href}>
																	{link.label}
																</Link>
															</li>
														))}
													</ul>
												</details>
											) : (
												<Link href={topic.href} className={styles.row}>
													{topic.label}
												</Link>
											)}
										</li>
									))}
								</ul>
							</>
						) : null}
					</nav>
				</div>
			</dialog>
		</>
	);
}
