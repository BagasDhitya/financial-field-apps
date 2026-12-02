/**
 * Makes the dashboard's DASHBOARD_PASSWORD_HASH (ADR-0027 1.2.0):
 *   pnpm dashboard:hash
 * asks for the password twice without showing it, then prints the scrypt
 * hash (`scrypt:N:r:p:salt:hash`; N = 2^15, r = 8, p = 1, 16-byte salt) and a
 * fresh DASHBOARD_SESSION_SECRET for a first setup. The password is
 * never printed, written or logged. Piped input (one line) works too, for
 * scripts. Same format as src/lib/dashboard-auth.ts.
 */
import { randomBytes, scrypt } from 'node:crypto';
import { stdin, stdout, stderr } from 'node:process';

const N = 2 ** 15;
const R = 8;
const P = 1;
const MIN_LENGTH = 12;

/** Reads one line from the terminal with nothing echoed. */
function askHidden(prompt) {
	return new Promise((resolve, reject) => {
		stderr.write(prompt);
		let value = '';
		stdin.setRawMode(true);
		stdin.resume();
		stdin.setEncoding('utf8');
		function onData(chunk) {
			for (const char of chunk) {
				if (char === '\r' || char === '\n') {
					finish();
					resolve(value);
					return;
				}
				if (char === '\u0003') {
					finish();
					reject(new Error('cancelled'));
					return;
				}
				if (char === '\u007f' || char === '\b') {
					value = value.slice(0, -1);
				} else {
					value += char;
				}
			}
		}
		function finish() {
			stdin.off('data', onData);
			stdin.setRawMode(false);
			stdin.pause();
			stderr.write('\n');
		}
		stdin.on('data', onData);
	});
}

/** Reads the first line of piped input. */
async function readPiped() {
	let text = '';
	for await (const chunk of stdin) {
		text += chunk;
	}
	return text.split(/\r?\n/)[0] ?? '';
}

function hash(password) {
	const salt = randomBytes(16);
	return new Promise((resolve, reject) => {
		scrypt(
			password.normalize('NFC'),
			salt,
			32,
			{ N, r: R, p: P, maxmem: 128 * N * R + 16 * 1024 * 1024 },
			(error, key) =>
				error
					? reject(error)
					: resolve(
							[
								'scrypt',
								N,
								R,
								P,
								salt.toString('base64'),
								key.toString('base64'),
							].join(':'),
						),
		);
	});
}

async function main() {
	let password;
	if (stdin.isTTY) {
		password = await askHidden('Dashboard password: ');
		const again = await askHidden('Repeat the password: ');
		if (password !== again) {
			stderr.write('The passwords differ. Nothing was made.\n');
			process.exit(1);
		}
	} else {
		password = await readPiped();
	}
	if (password.length < MIN_LENGTH) {
		stderr.write(`The password needs at least ${MIN_LENGTH} characters. Nothing was made.\n`);
		process.exit(1);
	}
	const value = await hash(password);
	stdout.write(
		[
			'',
			'Paste into Vercel (Settings → Environment Variables) or .env.local as is:',
			`DASHBOARD_PASSWORD_HASH=${value}`,
			'',
			'A new session secret, if this environment has none yet (keep the old one otherwise):',
			`DASHBOARD_SESSION_SECRET=${randomBytes(32).toString('base64url')}`,
			'',
		].join('\n'),
	);
}

main().catch((error) => {
	stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
	process.exit(1);
});
