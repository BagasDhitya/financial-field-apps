/**
 * The CMS's media origin (`CMS_MEDIA_URL`): where the CMS's uploads are served
 * from once they live in object storage (Cloudflare R2 since the CMS's
 * development branch, SPC-content-model §3), e.g. `https://pub-xxxx.r2.dev` or
 * a custom domain. The CMS then returns absolute file URLs on that origin, so
 * the image optimizer and the CSP must allow it. Pure and env-free: both
 * next.config.ts and the startup check use it.
 */

export type MediaOrigin =
	| { readonly kind: 'none' }
	| { readonly kind: 'origin'; readonly url: URL }
	| { readonly kind: 'invalid'; readonly problem: string };

/**
 * Empty is `none`. Anything else must be a bare `https://` origin: no path,
 * query, fragment or credentials. A problem never repeats the value, which
 * could hold a secret pasted by mistake.
 */
export function parseMediaOrigin(raw: string | undefined): MediaOrigin {
	const value = (raw ?? '').trim().replace(/\/+$/, '');
	if (value === '') {
		return { kind: 'none' };
	}
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return { kind: 'invalid', problem: 'is not a valid URL' };
	}
	if (url.protocol !== 'https:') {
		return { kind: 'invalid', problem: 'must start with https://' };
	}
	if (url.username !== '' || url.password !== '') {
		return { kind: 'invalid', problem: 'must not contain credentials' };
	}
	if (url.pathname !== '/' || url.search !== '' || url.hash !== '') {
		return { kind: 'invalid', problem: 'must be an origin only, with no path or query' };
	}
	return { kind: 'origin', url };
}
