/**
 * Which workflow source the dashboard uses. The CMS client runs only when
 * CMS_URL is set and WORKFLOW_SOURCE=cms; otherwise the local copy on the
 * hardcoded data. Decided once per process.
 */

import { env } from '@/lib/env';

import type { WorkflowClient } from './client';
import { CmsWorkflowClient } from './cms/client';
import { LocalWorkflowClient } from './local/client';

export type WorkflowSourceKind = 'local' | 'cms';

/** `cms` only with CMS_URL set and WORKFLOW_SOURCE=cms; otherwise `local`. */
export function workflowSourceKind(): WorkflowSourceKind {
	return env.cmsUrl !== '' && env.workflowSource === 'cms' ? 'cms' : 'local';
}

let instance: WorkflowClient | null = null;

/** The process-wide workflow client. */
export function workflowClient(): WorkflowClient {
	instance ??=
		workflowSourceKind() === 'cms' ? new CmsWorkflowClient() : new LocalWorkflowClient();
	return instance;
}

/** Problems with WORKFLOW_SOURCE, by setting name, for the startup report (W13). */
export function workflowSourceIssues(): string[] {
	const value = env.workflowSource;
	if (value !== '' && value !== 'local' && value !== 'cms') {
		return [`WORKFLOW_SOURCE must be 'local' or 'cms' (got an unrecognised value)`];
	}
	if (value === 'cms' && env.cmsUrl === '') {
		return ['WORKFLOW_SOURCE=cms needs CMS_URL set; falling back to the local workflow'];
	}
	return [];
}
