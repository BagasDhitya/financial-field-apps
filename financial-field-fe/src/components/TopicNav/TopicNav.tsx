'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { analytics } from '@/lib/analytics/events';
import type { MenuLink, TopicGroup } from '@/types';

import { Container } from '../Container/Container';
import { Icon } from '../Icon/Icon';

import styles from './TopicNav.module.css';

export type TopicNavProps = {
	topics: TopicGroup[];
	/** The landmark's name; only the harness changes it, to keep landmarks unique. */
	label?: string;
};

type OpenState = { index: number; path: string } | null;

function Column({ heading, links }: { heading: string; links: MenuLink[] }) {
	if (links.length === 0) {
		return null;
	}
	return (
		<div>
			<p className={`type-label ${styles.heading}`}>{heading}</p>
			<ul className={styles.links}>
				{links.map((link) => (
					<li key={link.href}>
						<Link href={link.href} className={styles.link}>
							{link.label}
						</Link>
					</li>
				))}
			</ul>
		</div>
	);
}

/**
 * The topic row under the brand row (REQ-NAV-001…003, ADR-0028), at every
 * width. Below 768 px each topic is a link and the row scrolls sideways. From
 * 768 px each topic is a disclosure button opening a full-width panel:
 * Subtopik, Alat and Terbaru di <topic>, each only when it has links, then
 * "Semua <topic>". Click, Enter or Space open it; Esc, an outside click, a
 * second activation, another topic or a route change close it, and Esc
 * returns focus. Nothing opens on hover. A topic is current on its own page.
 */
export function TopicNav({ topics, label = 'Topik berita' }: TopicNavProps) {
	const pathname = usePathname();
	// Open state is tied to the path it was opened on, so navigation closes it
	// without an effect (W7: state follows the route).
	const [open, setOpen] = useState<OpenState>(null);
	const openIndex = open && open.path === pathname ? open.index : null;
	const baseId = useId();
	const rootRef = useRef<HTMLDivElement>(null);
	const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

	const close = useCallback((returnFocus: boolean, index: number | null) => {
		setOpen(null);
		if (returnFocus && index !== null) {
			buttonRefs.current[index]?.focus();
		}
	}, []);

	useEffect(() => {
		if (openIndex === null) {
			return;
		}
		function onKey(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				close(true, openIndex);
			}
		}
		function onPointer(event: PointerEvent) {
			if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
				close(false, null);
			}
		}
		document.addEventListener('keydown', onKey);
		document.addEventListener('pointerdown', onPointer);
		// W7: every listener added here is removed here.
		return () => {
			document.removeEventListener('keydown', onKey);
			document.removeEventListener('pointerdown', onPointer);
		};
	}, [openIndex, close]);

	function toggle(index: number) {
		if (openIndex === index) {
			setOpen(null);
			return;
		}
		analytics.navOpen('desktop_panel');
		setOpen({ index, path: pathname });
	}

	return (
		<div ref={rootRef} className={styles.row}>
			<Container>
				<nav aria-label={label}>
					<ul className={styles.list}>
						{topics.map((topic, index) => {
							const current = pathname === topic.href;
							const isOpen = openIndex === index;
							const panelId = `${baseId}-${index}`;
							return (
								<li key={topic.href} className={styles.item}>
									<Link
										href={topic.href}
										className={styles.topicLink}
										aria-current={current ? 'page' : undefined}
									>
										{topic.label}
									</Link>
									<button
										ref={(node) => {
											buttonRefs.current[index] = node;
										}}
										type="button"
										className={styles.trigger}
										data-current={current ? '' : undefined}
										aria-expanded={isOpen}
										aria-controls={panelId}
										onClick={() => toggle(index)}
									>
										{topic.label}
										<span className={styles.chevron}>
											<Icon name="chevron-down" size={12} />
										</span>
									</button>
									<div id={panelId} className={styles.panel} hidden={!isOpen}>
										<div className={styles.inner}>
											<div className={styles.columns}>
												<Column
													heading="Subtopik"
													links={topic.subtopics}
												/>
												<Column heading="Alat" links={topic.tools} />
												<Column
													heading={`Terbaru di ${topic.label}`}
													links={topic.latest}
												/>
											</div>
											<Link href={topic.href} className={styles.all}>
												Semua {topic.label}
												<Icon name="arrow-right" size={16} />
											</Link>
										</div>
									</div>
								</li>
							);
						})}
					</ul>
				</nav>
			</Container>
		</div>
	);
}
