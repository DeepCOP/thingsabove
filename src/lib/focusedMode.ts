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

/** The account-wide values: `profiles.focused_mode` and `profiles.focused_progress_id`. */
export type FocusedModeValues = {
  enabled: boolean;
  progressId: string | null;
};

export type FocusedModeSettings = FocusedModeValues & {
  revision: number;
  syncedRevision: number;
  server: FocusedModeValues | null;
};

export const DEFAULT_FOCUSED_MODE_SETTINGS: FocusedModeSettings = {
  enabled: false,
  progressId: null,
  revision: 0,
  syncedRevision: 0,
  server: null,
};

export const sameFocusedModeValues = (a: FocusedModeValues | null, b: FocusedModeValues) =>
  !!a && a.enabled === b.enabled && a.progressId === b.progressId;

export const getFocusedHomeHref = (progressId: string): Href => ({
  pathname: '/app/plan_progress/[progressId]',
  params: { progressId },
});
