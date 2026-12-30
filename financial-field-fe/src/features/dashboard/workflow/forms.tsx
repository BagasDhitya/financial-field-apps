'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

import styles from '../Dashboard.module.css';

import { idle, type ActionState } from './action-state';

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** A submit button disabled while its form is pending. */
export function SubmitButton({
	children,
	variant = 'primary',
	confirm,
}: {
	children: ReactNode;
	variant?: 'primary' | 'secondary' | 'danger';
	/** A message to confirm before the form submits (window.confirm). */
	confirm?: string;
}) {
	const { pending } = useFormStatus();
	return (
		<button
			type="submit"
			className={`${styles.wfButton} ${styles[`wfButton_${variant}`]}`}
			disabled={pending}
			onClick={(event) => {
				if (confirm && !window.confirm(confirm)) {
					event.preventDefault();
				}
			}}
		>
			{pending ? 'Memproses…' : children}
		</button>
	);
}

/** Shows a form action's error or success note. */
function Feedback({ state, okText }: { state: ActionState; okText?: string }) {
	if (state.error) {
		return (
			<p className={styles.wfError} role="alert">
				{state.error}
			</p>
		);
	}
	if (state.ok && okText) {
		return (
			<p className={styles.wfOk} role="status">
				{okText}
			</p>
		);
	}
	return null;
}

/**
 * A form bound to a workflow server action, showing its error or success. The
 * children are the fields; `submit` is the button label.
 */
export function ActionForm({
	action,
	hidden = {},
	okText,
	children,
}: {
	action: Action;
	/** Hidden inputs, e.g. the article id. */
	hidden?: Record<string, string>;
	okText?: string;
	children: ReactNode;
}) {
	const [state, formAction] = useActionState(action, idle);
	return (
		<form action={formAction} className={styles.wfForm}>
			{Object.entries(hidden).map(([name, value]) => (
				<input key={name} type="hidden" name={name} value={value} />
			))}
			<Feedback state={state} okText={okText} />
			{children}
		</form>
	);
}

/** A single-button form (submit, publish, archive, open for review). */
export function ActionButton({
	action,
	hidden = {},
	label,
	variant = 'primary',
	confirm,
}: {
	action: Action;
	hidden?: Record<string, string>;
	label: string;
	variant?: 'primary' | 'secondary' | 'danger';
	confirm?: string;
}) {
	const [state, formAction] = useActionState(action, idle);
	return (
		<form action={formAction} className={styles.wfInlineForm}>
			{Object.entries(hidden).map(([name, value]) => (
				<input key={name} type="hidden" name={name} value={value} />
			))}
			<Feedback state={state} />
			<SubmitButton variant={variant} confirm={confirm}>
				{label}
			</SubmitButton>
		</form>
	);
}

/** An input with a live character count against a limit (SEO fields, Manual Book §6). */
export function CountedInput({
	name,
	label,
	defaultValue = '',
	max,
	textarea = false,
}: {
	name: string;
	label: string;
	defaultValue?: string;
	max: number;
	textarea?: boolean;
}) {
	const [value, setValue] = useState(defaultValue);
	const id = useId();
	const over = value.length > max;
	return (
		<div className={styles.wfField}>
			<label htmlFor={id} className={styles.wfLabel}>
				{label}
			</label>
			{textarea ? (
				<textarea
					id={id}
					name={name}
					className={styles.wfTextarea}
					rows={3}
					value={value}
					onChange={(event) => setValue(event.target.value)}
				/>
			) : (
				<input
					id={id}
					name={name}
					className={styles.wfInput}
					value={value}
					onChange={(event) => setValue(event.target.value)}
				/>
			)}
			<p className={`${styles.wfHint} ${over ? styles.wfHintOver : ''}`}>
				{value.length} / {max} karakter
			</p>
		</div>
	);
}

/** A slug input with a "Dari judul" button that slugifies the title field. */
export function SlugField({
	name,
	defaultValue,
	title,
}: {
	name: string;
	defaultValue: string;
	title: string;
}) {
	const [value, setValue] = useState(defaultValue);
	const id = useId();
	const fromTitle = () =>
		setValue(
			title
				.toLowerCase()
				.normalize('NFKD')
				.replace(/[\u0300-\u036f]/g, '')
				.replace(/[^a-z0-9\s-]/g, '')
				.trim()
				.replace(/\s+/g, '-')
				.replace(/-+/g, '-'),
		);
	return (
		<div className={styles.wfField}>
			<label htmlFor={id} className={styles.wfLabel}>
				Slug URL
			</label>
			<div className={styles.wfInline}>
				<input
					id={id}
					name={name}
					className={styles.wfInput}
					value={value}
					onChange={(event) => setValue(event.target.value)}
				/>
				<button type="button" className={styles.wfGhost} onClick={fromTitle}>
					Dari judul
				</button>
			</div>
		</div>
	);
}

/**
 * The schedule field with a warning when the chosen time is under seven days
 * away (Manual Book §6, a reminder, not a lock).
 */
export function ScheduleField({
	name,
	defaultValue = '',
}: {
	name: string;
	defaultValue?: string;
}) {
	const [value, setValue] = useState(defaultValue);
	const [soon, setSoon] = useState(false);
	const id = useId();
	// The "under seven days" check reads the clock, so it runs in the change
	// handler (an event), never during render (react-hooks/purity). It is a
	// warning, not a lock (Manual Book §6).
	const onChange = (next: string) => {
		setValue(next);
		if (!next) {
			setSoon(false);
			return;
		}
		const diff = new Date(next).getTime() - Date.now();
		setSoon(diff > 0 && diff < 7 * 24 * 60 * 60 * 1000);
	};
	return (
		<div className={styles.wfField}>
			<label htmlFor={id} className={styles.wfLabel}>
				Tanggal &amp; waktu terbit
			</label>
			<input
				id={id}
				name={name}
				type="datetime-local"
				className={styles.wfInput}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
			{soon ? (
				<p className={styles.wfWarn} role="status">
					Jadwal kurang dari 7 hari dari sekarang. Tetap bisa disimpan.
				</p>
			) : null}
		</div>
	);
}

/**
 * The homepage-placement chooser (Manual Book §6): No Placement, Hero Banner or
 * Sorotan Redaksi. The banner fields show only for Hero Banner, and choosing
 * Hero Banner confirms the single-slot swap.
 */
export function PlacementFields({
	current,
	bannerTitle = '',
	bannerLead = '',
}: {
	current: 'none' | 'banner' | 'pick';
	bannerTitle?: string;
	bannerLead?: string;
}) {
	const [choice, setChoice] = useState(current);
	return (
		<div className={styles.wfField}>
			<fieldset className={styles.wfFieldset}>
				<legend className={styles.wfLabel}>Penempatan beranda</legend>
				{(
					[
						['none', 'Tanpa penempatan'],
						['banner', 'Hero Banner (satu slot)'],
						['pick', 'Sorotan Redaksi'],
					] as const
				).map(([value, label]) => (
					<label key={value} className={styles.wfRadio}>
						<input
							type="radio"
							name="placement"
							value={value}
							checked={choice === value}
							onChange={() => setChoice(value)}
							onClick={(event) => {
								if (
									value === 'banner' &&
									current !== 'banner' &&
									!window.confirm(
										'Hero Banner hanya punya satu slot. Mengganti akan melepas banner artikel lain. Lanjutkan?',
									)
								) {
									event.preventDefault();
								}
							}}
						/>
						{label}
					</label>
				))}
			</fieldset>
			{choice === 'banner' ? (
				<div className={styles.wfBannerFields}>
					<label className={styles.wfLabel}>
						Judul banner (opsional)
						<input
							name="banner_title"
							className={styles.wfInput}
							defaultValue={bannerTitle}
						/>
					</label>
					<label className={styles.wfLabel}>
						Teks banner (opsional)
						<textarea
							name="banner_lead_text"
							className={styles.wfTextarea}
							rows={2}
							defaultValue={bannerLead}
						/>
					</label>
				</div>
			) : null}
		</div>
	);
}
