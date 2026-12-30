/**
 * The workflow's errors, shaped like Strapi's so the local copy and the CMS
 * fail the same way. A failed request is a WorkflowError
 * carrying the HTTP status, the Strapi error name and the message.
 */

export type StrapiErrorName =
	| 'ValidationError'
	| 'ApplicationError'
	| 'UnauthorizedError'
	| 'ForbiddenError'
	| 'NotFoundError';

/** A request the local copy or the CMS refused, with the HTTP status. */
export class WorkflowError extends Error {
	constructor(
		readonly status: number,
		readonly errorName: StrapiErrorName,
		message: string,
	) {
		super(message);
		this.name = 'WorkflowError';
	}
}

/** 400, the CMS's ctx.badRequest. */
export const badRequest = (message: string): WorkflowError =>
	new WorkflowError(400, 'ValidationError', message);

/** 401, the CMS's ctx.unauthorized. */
export const unauthorized = (message = 'Autentikasi diperlukan'): WorkflowError =>
	new WorkflowError(401, 'UnauthorizedError', message);

/** 403, the CMS's ctx.forbidden. */
export const forbidden = (message = 'Forbidden'): WorkflowError =>
	new WorkflowError(403, 'ForbiddenError', message);

/** 404, the CMS's ctx.notFound. */
export const notFound = (message = 'Not Found'): WorkflowError =>
	new WorkflowError(404, 'NotFoundError', message);

/** The Strapi response body for an error, as the HTTP routes return it. */
export function errorBody(error: WorkflowError): {
	data: null;
	error: { status: number; name: string; message: string };
} {
	return {
		data: null,
		error: { status: error.status, name: error.errorName, message: error.message },
	};
}
