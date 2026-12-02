import Link from 'next/link';

import { Container } from '@/components/Container/Container';
import { routes } from '@/lib/routes';

import styles from './ComingSoonView.module.css';

export type ComingSoonViewProps = {
	/** The section's name, above the heading. */
	label: string;
};

/** A section that is not open yet (ADR-0028): its name, "Segera hadir", and a way on. */
export function ComingSoonView({ label }: ComingSoonViewProps) {
	return (
		<Container>
			<div className={styles.root}>
				<p className="type-label">{label}</p>
				<h1 className={styles.title}>Segera hadir</h1>
				<p className={styles.text}>
					Halaman ini sedang kami siapkan. Sementara itu, baca{' '}
					<Link href={routes.latest()}>berita terbaru</Link>.
				</p>
			</div>
		</Container>
	);
}
