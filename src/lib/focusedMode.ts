import type { Href } from 'expo-router';

/**
 * Options a plan owner can attach to an invite link. They travel as query
 * parameters (`?view=focused&version=NIV`) and are saved on the device as soon
 * as the link is opened, so they survive sign-in and sign-up before the invite
 * is accepted.
 */
export type InviteLinkSetup = {
  focusedMode: boolean;
  versionId: string | null;
};

export const INVITE_VIEW_PARAM = 'view';
export const INVITE_VIEW_FOCUSED = 'focused';
export const INVITE_VERSION_PARAM = 'version';

export const EMPTY_INVITE_LINK_SETUP: InviteLinkSetup = { focusedMode: false, versionId: null };

const VERSION_ID_PATTERN = /^[A-Z0-9_-]{1,64}$/;

const getFirstParam = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const normalizeInviteVersionId = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return VERSION_ID_PATTERN.test(normalized) ? normalized : null;
};

/** Reads the link options from route params; null when the link carries none. */
export const parseInviteLinkSetup = (params: {
  view?: string | string[];
  version?: string | string[];
}): InviteLinkSetup | null => {
  const focusedMode = getFirstParam(params.view)?.trim().toLowerCase() === INVITE_VIEW_FOCUSED;
  const versionId = normalizeInviteVersionId(getFirstParam(params.version));

  if (!focusedMode && !versionId) return null;

  return { focusedMode, versionId };
};

export const inviteLinkSetupToParams = (
  setup?: InviteLinkSetup | null,
): Record<string, string | undefined> => ({
  [INVITE_VIEW_PARAM]: setup?.focusedMode ? INVITE_VIEW_FOCUSED : undefined,
  [INVITE_VERSION_PARAM]: normalizeInviteVersionId(setup?.versionId) ?? undefined,
});

/**
 * One account's focused-mode settings as kept on the device. `enabled` and
 * `planId` mirror the account-wide settings (`profiles.focused_mode`, `profiles.focused_plan_id`);
 * `revision` counts local edits and `syncedRevision` the last one the server
 * accepted, so unsent edits survive restarts and are sent when online.
 * `progressId` is a device-only hint: the run of the plan last opened, so the
 * app can open it at once, before the plan list has loaded.
 */
export type FocusedModeSettings = {
  enabled: boolean;
  planId: string | null;
  progressId: string | null;
  revision: number;
  syncedRevision: number;
};

export const DEFAULT_FOCUSED_MODE_SETTINGS: FocusedModeSettings = {
  enabled: false,
  planId: null,
  progressId: null,
  revision: 0,
  syncedRevision: 0,
};

export type FocusablePlanProgress = {
  plan_id: string;
  progress_id: string;
  completed_once: boolean | null;
};

/**
 * The run of the focused plan to show: the hinted run while it still exists,
 * else the newest unfinished run, else the newest finished one, so a
 * completed plan stays on screen. `progresses` is newest first.
 */
export const pickFocusedProgress = <T extends FocusablePlanProgress>(
  progresses: readonly T[],
  planId: string,
  hintProgressId?: string | null,
): T | null => {
  const runs = progresses.filter((progress) => progress.plan_id === planId);

  return (
    runs.find((progress) => progress.progress_id === hintProgressId) ??
    runs.find((progress) => !progress.completed_once) ??
    runs[0] ??
    null
  );
};

export const getFocusedHomeHref = (progressId: string): Href => ({
  pathname: '/app/plan_progress/[progressId]',
  params: { progressId },
});
