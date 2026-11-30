import type { ReactNode } from 'react';

import { SiteShell } from '@/features/site/SiteShell';

/** Every public page sits in the site frame (ADR-0027 keeps the dashboard out of it). */
export default function SiteLayout({ children }: { children: ReactNode }) {
	return <SiteShell>{children}</SiteShell>;
}
