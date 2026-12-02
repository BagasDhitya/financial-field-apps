import type { Metadata } from 'next';

import { isDashboardAuthConfigured, safeNextPath } from '@/lib/dashboard-auth';
import { env } from '@/lib/env';

import { SignInView } from '@/features/dashboard/SignInView';

export const metadata: Metadata = { title: 'Masuk' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DashboardSignIn({ searchParams }: Props) {
	const { ke } = await searchParams;
	return (
		<SignInView
			next={safeNextPath(Array.isArray(ke) ? ke[0] : ke)}
			configured={isDashboardAuthConfigured(env.dashboardAuth)}
		/>
	);
}
