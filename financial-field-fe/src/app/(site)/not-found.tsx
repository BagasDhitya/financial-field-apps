import type { Metadata } from 'next';

import { NotFoundView } from '@/features/site/NotFoundView';

export const metadata: Metadata = {
	title: 'Halaman tidak ditemukan',
	robots: { index: false, follow: true },
};

/** Custom 404 inside the site frame (REQ-PAGE-002). */
export default function NotFound() {
	return <NotFoundView />;
}
