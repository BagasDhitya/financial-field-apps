import Image from 'next/image';

import type { MediaAsset } from '@/types';

import styles from './CmsImage.module.css';

export type CmsImageProps = {
	image: MediaAsset;
	/** Responsive `sizes` for the slot the image fills (REQ-PERF-001). */
	sizes: string;
	/** Crop box. Omit to render at the asset's own ratio. */
	ratio?: '16/9' | '4/3' | '1/1';
	/**
	 * The LCP image: eager and fetchpriority=high, never lazy (REQ-PERF-002).
	 * Next 16 recommends this over the `preload` prop for hero images.
	 */
	preload?: boolean;
	/** Card images are decorative: the title link names the card (REQ-A11Y-009). */
	decorative?: boolean;
	/**
	 * Cover the parent instead (a backdrop, such as the home lead). The parent
	 * must be positioned (next/image's rule for `fill`), and the image must be
	 * its first child so later children paint above it.
	 */
	fill?: boolean;
};

/**
 * next/image for a content image (MediaAsset). With `ratio` the image fills a cropped box;
 * with `fill` it covers its positioned parent, behind the content; without
 * either it keeps the asset's own size. Decorative images get an empty alt.
 */
export function CmsImage({
	image,
	sizes,
	ratio,
	preload = false,
	decorative = false,
	fill = false,
}: CmsImageProps) {
	const alt = decorative ? '' : (image.alternativeText ?? '');

	if (fill) {
		return (
			<Image
				src={image.url}
				alt={alt}
				fill
				sizes={sizes}
				loading={preload ? 'eager' : 'lazy'}
				fetchPriority={preload ? 'high' : undefined}
				className={`${styles.cover} ${styles.backdrop}`}
			/>
		);
	}

	if (ratio) {
		return (
			<span className={styles.box} style={{ aspectRatio: ratio }}>
				<Image
					src={image.url}
					alt={alt}
					fill
					sizes={sizes}
					loading={preload ? 'eager' : 'lazy'}
					fetchPriority={preload ? 'high' : undefined}
					className={styles.cover}
				/>
			</span>
		);
	}

	return (
		<Image
			src={image.url}
			alt={alt}
			width={image.width ?? 1200}
			height={image.height ?? 675}
			sizes={sizes}
			loading={preload ? 'eager' : 'lazy'}
			fetchPriority={preload ? 'high' : undefined}
			className={styles.natural}
		/>
	);
}
