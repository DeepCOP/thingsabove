import type { Href } from 'expo-router';

/**
 * Options a plan owner can attach to an invite link. They travel as query
 * parameters (`?view=plan&version=NIV`) so no backend change is needed, and
 * are saved on the device as soon as the link is opened so they survive the
 * sign-in, sign-up and onboarding steps before the invite is accepted.
 */
export type InviteLinkSetup = {
  planOnly: boolean;
  versionId: string | null;
};

export const INVITE_VIEW_PARAM = 'view';
export const INVITE_VIEW_PLAN_ONLY = 'plan';
export const INVITE_VERSION_PARAM = 'version';

export const EMPTY_INVITE_LINK_SETUP: InviteLinkSetup = { planOnly: false, versionId: null };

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
  const planOnly = getFirstParam(params.view)?.trim().toLowerCase() === INVITE_VIEW_PLAN_ONLY;
  const versionId = normalizeInviteVersionId(getFirstParam(params.version));

  if (!planOnly && !versionId) return null;

  return { planOnly, versionId };
};

export const inviteLinkSetupToParams = (
  setup?: InviteLinkSetup | null,
): Record<string, string | undefined> => ({
  [INVITE_VIEW_PARAM]: setup?.planOnly ? INVITE_VIEW_PLAN_ONLY : undefined,
  [INVITE_VERSION_PARAM]: normalizeInviteVersionId(setup?.versionId) ?? undefined,
});

export type PlanOnlyModeState = {
  userId: string;
  progressId: string;
  planId: string;
  groupId: string | null;
};

export const getPlanOnlyHomeHref = (planOnly: Pick<PlanOnlyModeState, 'progressId'>): Href => ({
  pathname: '/app/plan_progress/[progressId]',
  params: { progressId: planOnly.progressId },
});
