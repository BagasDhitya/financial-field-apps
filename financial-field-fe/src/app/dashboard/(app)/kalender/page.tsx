import type { Metadata } from 'next';

import { getAllArticleSummaries } from '@/lib/content/articles';

import { CalendarView } from '@/features/dashboard/CalendarView';
import { dayWib, monthToShow } from '@/features/dashboard/select';

export const metadata: Metadata = { title: 'Kalender redaksi' };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DashboardCalendar({ searchParams }: Props) {
	const [articles, query] = await Promise.all([getAllArticleSummaries(), searchParams]);
	const asked = Array.isArray(query.bulan) ? query.bulan[0] : query.bulan;
	const today = (dayWib(new Date().toISOString()) ?? '1970-01-01').slice(0, 7);
	return <CalendarView month={monthToShow(asked, articles, today)} articles={articles} />;
}
