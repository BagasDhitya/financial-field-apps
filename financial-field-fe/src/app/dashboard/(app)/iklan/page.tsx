import type { Metadata } from 'next';

import { features } from '@/lib/features';

import { AdsView } from '@/features/dashboard/AdsView';

export const metadata: Metadata = { title: 'Slot iklan' };

export default function DashboardAds() {
	return <AdsView adsEnabled={features.ads} />;
}
