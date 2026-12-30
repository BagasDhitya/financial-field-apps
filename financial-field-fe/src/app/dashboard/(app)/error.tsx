'use client';

import { useEffect } from 'react';

import { log } from '@/lib/log';

import styles from '@/features/dashboard/Dashboard.module.css';
import { PageHead } from '@/features/dashboard/parts';

type ErrorProps = { error: Error & { digest?: string }; reset: () => void };

/**
 * A failure inside a signed-in dashboard screen. Rendering here keeps the
 * dashboard frame and the menu, so the editor can move to another screen
 * instead of losing the whole page to the global fallback.
 */
export default function DashboardError({ error, reset }: ErrorProps) {
	useEffect(() => {
		log.error('dashboard::DashboardError', 'render failed', error.digest ?? error.name);
	}, [error]);

	return (
		<>
			<PageHead
				title="Halaman ini gagal dimuat"
				lead="Ada gangguan saat menyiapkan layar ini. Perubahan yang sudah tersimpan tidak terpengaruh."
			/>
			<p className={styles.wfError}>
				Coba muat ulang layar ini. Kalau masih gagal, pilih menu lain lalu kembali ke sini.
			</p>
			<div className={styles.wfActionsRow}>
				<button
					type="button"
					className={`${styles.wfButton} ${styles.wfButton_primary}`}
					onClick={reset}
				>
					Coba lagi
				</button>
			</div>
		</>
	);
}
