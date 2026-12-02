import type { Metadata } from 'next';

import { routes } from '@/lib/routes';
import { buildMetadata } from '@/lib/seo/metadata';

import { ComingSoonView } from '@/features/page/ComingSoonView';

/** Safety-net window. Keep in sync with REVALIDATE.staticPage (revalidate.test.ts). */
export const revalidate = 86400;

const TITLE = 'Suara';

export function generateMetadata(): Metadata {
	return buildMetadata({
		title: TITLE,
		description: 'Rubrik Suara Financial Field Indonesia sedang disiapkan.',
		path: routes.columns(),
		// Nothing to index until the section opens (ADR-0028).
		noIndex: true,
	});
}

/** Suara, "Segera hadir" as on the reference site (ADR-0028); its columns stay as articles. */
export default function SuaraPage() {
	return <ComingSoonView label={TITLE} />;
}
