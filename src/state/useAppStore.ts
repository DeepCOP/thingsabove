import { DEFAULT_BOOK_ID, getCanonicalBookIdByName } from '@/src/bible/books';
import { isLanguagePreference, type LanguagePreference } from '@/src/i18n/languages';
import type {
  BibleVersionId,
  BibleVersionInstallState,
  BibleVersionInstallStatus,
  BibleVersionManifestEntry,
} from '@/src/bible/types';
import {
  DEFAULT_FOCUSED_MODE_SETTINGS,
  normalizeInviteVersionId,
  sameFocusedModeValues,
  type FocusedModeSettings,
  type FocusedModeValues,
  type InviteLinkSetup,
} from '@/src/lib/focusedMode';
import { DevotionalDays } from '@/src/types/types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type SelectedBibleBook = {
  bookId: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
};

export type BibleVerseHighlight = {
  bookId: string;
  chapter: number;
  verse: number;
  createdAt: string;
};

type BibleVerseHighlightReference = Pick<BibleVerseHighlight, 'bookId' | 'chapter' | 'verse'>;

export const getBibleVerseHighlightKey = ({
  bookId,
  chapter,
  verse,
}: BibleVerseHighlightReference) => `${bookId}:${chapter}:${verse}`;

type SortOption = 'Recent' | 'Trending';
type ThemeMode = 'light' | 'dark' | 'system';

type ReflectAndShareRequest = {
  progressId: string;
  dayId: string;
  token: string;
};

/** Link options saved when an invite link is opened, until it is accepted or declined. */
export type PendingInviteSetup = InviteLinkSetup & {
  groupId: string;
  savedAt: string;
};

/** A Bible version from an accepted invite, applied once the version catalog has it. */
export type PendingBibleVersion = {
  userId: string;
  versionId: string;
  savedAt: string;
};

type AppState = {
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => void;

  language: LanguagePreference;
  setLanguage: (language: LanguagePreference) => void;

  missedDays: DevotionalDays[] | null;
  setMissedDays: (days: DevotionalDays[]) => void;
  reflectAndShareRequest: ReflectAndShareRequest | null;
  setReflectAndShareRequest: (request: ReflectAndShareRequest) => void;
  clearReflectAndShareRequest: () => void;
  version: BibleVersionId;
  setVersion: (v: BibleVersionId) => void;
  bibleVersionStates: Partial<Record<BibleVersionId, BibleVersionInstallState>>;
  setBibleVersionState: (
    versionId: BibleVersionId,
    patch: Partial<BibleVersionInstallState>,
  ) => void;
  clearBibleVersionState: (versionId: BibleVersionId) => void;
  savedBibleVersions: Partial<Record<BibleVersionId, BibleVersionManifestEntry>>;
  saveBibleVersion: (version: BibleVersionManifestEntry) => void;
  forgetBibleVersion: (versionId: BibleVersionId) => void;

  isGrid: boolean;
  setIsGrid: (isGrid: boolean) => void;

  sort: SortOption;
  setSort: (s: SortOption) => void;

  user: any;
  setUser: (u: any) => void;

  selectedBook: SelectedBibleBook;
  setSelectedBook: (book: SelectedBibleBook) => void;
  bibleVerseHighlights: Record<string, BibleVerseHighlight>;
  toggleBibleVerseHighlights: (references: BibleVerseHighlightReference[]) => void;

  currentPlan: any;
  setCurrentPlan: (plan: any) => void;

  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;

  /** Focused-mode settings by account id; see FocusedModeSettings. */
  focusedMode: Record<string, FocusedModeSettings>;
  /** A local edit of the account-wide settings, sent to the server by useFocusedModeSync. */
  updateFocusedMode: (userId: string, patch: Partial<FocusedModeValues>) => void;
  /** Applies the server's settings, unless local edits are still waiting to be sent. */
  applyRemoteFocusedMode: (userId: string, remote: FocusedModeValues) => void;
  /** Records that the server now holds `sent`, the values of local edit `revision`. */
  markFocusedModeSynced: (userId: string, revision: number, sent: FocusedModeValues) => void;

  pendingInviteSetup: PendingInviteSetup | null;
  setPendingInviteSetup: (setup: PendingInviteSetup) => void;
  clearPendingInviteSetup: () => void;

  pendingBibleVersion: PendingBibleVersion | null;
  setPendingBibleVersion: (pending: PendingBibleVersion) => void;
  clearPendingBibleVersion: () => void;
};

type PersistedAppState = Pick<
  AppState,
  | 'user'
  | 'hasCompletedOnboarding'
  | 'language'
  | 'isGrid'
  | 'sort'
  | 'version'
  | 'bibleVersionStates'
  | 'savedBibleVersions'
  | 'selectedBook'
  | 'bibleVerseHighlights'
  | 'currentPlan'
  | 'theme'
  | 'focusedMode'
  | 'pendingInviteSetup'
  | 'pendingBibleVersion'
>;

const DEFAULT_SELECTED_BOOK: SelectedBibleBook = {
  bookId: DEFAULT_BOOK_ID,
  chapter: 1,
};

const DEFAULT_PERSISTED_STATE: PersistedAppState = {
  user: null,
  hasCompletedOnboarding: false,
  language: 'system',
  isGrid: false,
  sort: 'Recent',
  version: 'KJV',
  bibleVersionStates: {},
  savedBibleVersions: {},
  selectedBook: DEFAULT_SELECTED_BOOK,
  bibleVerseHighlights: {},
  currentPlan: null,
  theme: 'system',
  focusedMode: {},
  pendingInviteSetup: null,
  pendingBibleVersion: null,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const hasOwn = (value: Record<string, unknown>, key: string) =>
  Object.prototype.hasOwnProperty.call(value, key);

const toPositiveNumber = (value: unknown, fallback?: number) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
};

const normalizeBibleVersionId = (value: unknown): BibleVersionId | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const normalized = value.trim().toUpperCase();
  return normalized ? normalized : null;
};

const isSortOption = (value: unknown): value is SortOption =>
  value === 'Recent' || value === 'Trending';

const isThemeMode = (value: unknown): value is ThemeMode =>
  value === 'light' || value === 'dark' || value === 'system';

const isBibleVersionInstallStatus = (value: unknown): value is BibleVersionInstallStatus =>
  value === 'not_downloaded' ||
  value === 'downloading' ||
  value === 'downloaded' ||
  value === 'error';

const normalizeSelectedBook = (value: unknown): SelectedBibleBook => {
  const selectedBook = value as
    | (Partial<SelectedBibleBook> & {
        name?: string;
      })
    | undefined;

  return {
    bookId:
      getCanonicalBookIdByName(selectedBook?.bookId) ||
      (typeof selectedBook?.bookId === 'string' && selectedBook.bookId.trim().toUpperCase()) ||
      getCanonicalBookIdByName(selectedBook?.name) ||
      DEFAULT_BOOK_ID,
    chapter: toPositiveNumber(selectedBook?.chapter, 1) ?? 1,
    verseStart: toPositiveNumber(selectedBook?.verseStart),
    verseEnd: toPositiveNumber(selectedBook?.verseEnd),
  };
};

const normalizeBibleVersionState = (value: unknown): BibleVersionInstallState | null => {
  if (!isRecord(value) || !isBibleVersionInstallStatus(value.status)) {
    return null;
  }

  return {
    status: value.status === 'downloading' ? 'error' : value.status,
    localUri: typeof value.localUri === 'string' ? value.localUri : undefined,
    installedAt: typeof value.installedAt === 'string' ? value.installedAt : undefined,
    sizeBytes: toPositiveNumber(value.sizeBytes),
    checksum:
      typeof value.checksum === 'string' || value.checksum === null ? value.checksum : undefined,
    error:
      value.status === 'downloading'
        ? 'Download interrupted. Please try again.'
        : typeof value.error === 'string' || value.error === null
          ? value.error
          : undefined,
  };
};

const normalizeBibleVersionStates = (
  value: unknown,
): Partial<Record<BibleVersionId, BibleVersionInstallState>> => {
  if (!isRecord(value)) {
    return {};
  }

  const normalizedEntries = Object.entries(value).flatMap(([versionId, state]) => {
    const normalizedVersionId = normalizeBibleVersionId(versionId);
    const normalizedState = normalizeBibleVersionState(state);

    if (!normalizedVersionId || !normalizedState) {
      return [];
    }

    return [[normalizedVersionId, normalizedState] as const];
  });

  return Object.fromEntries(normalizedEntries);
};

// Persist catalog metadata only. Never persist a reader, bundled loader, or scripture content.
const normalizeSavedBibleVersion = (value: unknown): BibleVersionManifestEntry | null => {
  if (!isRecord(value)) return null;
  const id = normalizeBibleVersionId(value.id);
  const source = value.source ?? 'offline';
  if (
    !id ||
    !['offline', 'youversion', 'esv', 'apiBible'].includes(String(source)) ||
    typeof value.shortLabel !== 'string' ||
    !value.shortLabel.trim() ||
    typeof value.label !== 'string' ||
    !value.label.trim() ||
    (source !== 'offline' &&
      (typeof value.providerBibleId !== 'string' || !value.providerBibleId.trim()))
  ) {
    return null;
  }

  return {
    id,
    source: source as BibleVersionManifestEntry['source'],
    providerBibleId: typeof value.providerBibleId === 'string' ? value.providerBibleId : undefined,
    shortLabel: value.shortLabel,
    label: value.label,
    description: typeof value.description === 'string' ? value.description : '',
    copyright:
      typeof value.copyright === 'string' && value.copyright.trim().length <= 20_000
        ? value.copyright.trim()
        : undefined,
    attributionUrl:
      value.attributionUrl === 'https://www.esv.org/' ||
      value.attributionUrl === 'https://docs.api.bible/' ||
      value.attributionUrl === 'https://www.bible.com/'
        ? value.attributionUrl
        : undefined,
    language: typeof value.language === 'string' ? value.language : null,
    sizeBytes: toPositiveNumber(value.sizeBytes, 0) ?? 0,
    localFilename: typeof value.localFilename === 'string' ? value.localFilename : '',
    isBundled: value.isBundled === true,
    storagePath: typeof value.storagePath === 'string' ? value.storagePath : null,
    downloadUrl: typeof value.downloadUrl === 'string' ? value.downloadUrl : null,
    checksum: typeof value.checksum === 'string' ? value.checksum : null,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : null,
  };
};

const normalizeSavedBibleVersions = (
  value: unknown,
): Partial<Record<BibleVersionId, BibleVersionManifestEntry>> => {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.values(value).flatMap((entry) => {
      const normalized = normalizeSavedBibleVersion(entry);
      return normalized ? [[normalized.id, normalized]] : [];
    }),
  );
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const toRevision = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : 0;

const normalizeFocusedMode = (value: unknown): Record<string, FocusedModeSettings> => {
  if (!isRecord(value)) return {};

  return Object.fromEntries(
    Object.entries(value).flatMap(([userId, entry]) => {
      if (!isNonEmptyString(userId) || !isRecord(entry)) return [];
      const revision = toRevision(entry.revision);
      const server = isRecord(entry.server)
        ? {
            enabled: entry.server.enabled === true,
            progressId: isNonEmptyString(entry.server.progressId) ? entry.server.progressId : null,
          }
        : null;

      return [
        [
          userId,
          {
            enabled: entry.enabled === true,
            progressId: isNonEmptyString(entry.progressId) ? entry.progressId : null,
            revision,
            syncedRevision: Math.min(toRevision(entry.syncedRevision), revision),
            server,
          },
        ],
      ];
    }),
  );
};

const normalizePendingInviteSetup = (value: unknown): PendingInviteSetup | null => {
  if (!isRecord(value) || !isNonEmptyString(value.groupId)) return null;
  const focusedMode = value.focusedMode === true;
  const versionId = normalizeInviteVersionId(value.versionId);
  if (!focusedMode && !versionId) return null;

  return {
    groupId: value.groupId,
    focusedMode,
    versionId,
    savedAt: isNonEmptyString(value.savedAt) ? value.savedAt : new Date(0).toISOString(),
  };
};

const normalizePendingBibleVersion = (value: unknown): PendingBibleVersion | null => {
  if (!isRecord(value) || !isNonEmptyString(value.userId)) return null;
  const versionId = normalizeInviteVersionId(value.versionId);
  if (!versionId) return null;

  return {
    userId: value.userId,
    versionId,
    savedAt: isNonEmptyString(value.savedAt) ? value.savedAt : new Date(0).toISOString(),
  };
};

const normalizeBibleVerseHighlights = (value: unknown): Record<string, BibleVerseHighlight> => {
  if (!isRecord(value)) {
    return {};
  }

  const normalizedHighlights: Record<string, BibleVerseHighlight> = {};

  Object.values(value).forEach((entry) => {
    if (!isRecord(entry)) {
      return;
    }

    const rawBookId = typeof entry.bookId === 'string' ? entry.bookId : '';
    const bookId =
      getCanonicalBookIdByName(rawBookId) || (rawBookId.trim() && rawBookId.trim().toUpperCase());
    const chapter = toPositiveNumber(entry.chapter);
    const verse = toPositiveNumber(entry.verse);

    if (!bookId || !chapter || !verse) {
      return;
    }

    const highlight: BibleVerseHighlight = {
      bookId,
      chapter,
      verse,
      createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : '1970-01-01T00:00:00.000Z',
    };

    normalizedHighlights[getBibleVerseHighlightKey(highlight)] = highlight;
  });

  return normalizedHighlights;
};

const partializeAppState = (state: AppState): PersistedAppState => ({
  user: state.user,
  hasCompletedOnboarding: state.hasCompletedOnboarding,
  language: state.language,
  isGrid: state.isGrid,
  sort: state.sort,
  version: state.version,
  bibleVersionStates: state.bibleVersionStates,
  savedBibleVersions: state.savedBibleVersions,
  selectedBook: state.selectedBook,
  bibleVerseHighlights: state.bibleVerseHighlights,
  currentPlan: state.currentPlan,
  theme: state.theme,
  focusedMode: state.focusedMode,
  pendingInviteSetup: state.pendingInviteSetup,
  pendingBibleVersion: state.pendingBibleVersion,
});

const migrateAppState = (persistedState: unknown): PersistedAppState => {
  if (!isRecord(persistedState)) {
    return DEFAULT_PERSISTED_STATE;
  }

  return {
    user: hasOwn(persistedState, 'user') ? persistedState.user : DEFAULT_PERSISTED_STATE.user,
    hasCompletedOnboarding:
      typeof persistedState.hasCompletedOnboarding === 'boolean'
        ? persistedState.hasCompletedOnboarding
        : DEFAULT_PERSISTED_STATE.hasCompletedOnboarding,
    language: isLanguagePreference(persistedState.language)
      ? persistedState.language
      : DEFAULT_PERSISTED_STATE.language,
    isGrid:
      typeof persistedState.isGrid === 'boolean'
        ? persistedState.isGrid
        : DEFAULT_PERSISTED_STATE.isGrid,
    sort: isSortOption(persistedState.sort) ? persistedState.sort : DEFAULT_PERSISTED_STATE.sort,
    version: normalizeBibleVersionId(persistedState.version) ?? DEFAULT_PERSISTED_STATE.version,
    bibleVersionStates: normalizeBibleVersionStates(persistedState.bibleVersionStates),
    savedBibleVersions: normalizeSavedBibleVersions(persistedState.savedBibleVersions),
    selectedBook: normalizeSelectedBook(persistedState.selectedBook),
    bibleVerseHighlights: normalizeBibleVerseHighlights(persistedState.bibleVerseHighlights),
    currentPlan: hasOwn(persistedState, 'currentPlan')
      ? persistedState.currentPlan
      : DEFAULT_PERSISTED_STATE.currentPlan,
    theme: isThemeMode(persistedState.theme) ? persistedState.theme : DEFAULT_PERSISTED_STATE.theme,
    focusedMode: normalizeFocusedMode(persistedState.focusedMode),
    pendingInviteSetup: normalizePendingInviteSetup(persistedState.pendingInviteSetup),
    pendingBibleVersion: normalizePendingBibleVersion(persistedState.pendingBibleVersion),
  };
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasCompletedOnboarding: DEFAULT_PERSISTED_STATE.hasCompletedOnboarding,
      completeOnboarding: () => set({ hasCompletedOnboarding: true }),

      language: DEFAULT_PERSISTED_STATE.language,
      setLanguage: (language) => set({ language }),

      missedDays: null,
      setMissedDays: (days) => set({ missedDays: days }),
      reflectAndShareRequest: null,
      setReflectAndShareRequest: (reflectAndShareRequest) => set({ reflectAndShareRequest }),
      clearReflectAndShareRequest: () => set({ reflectAndShareRequest: null }),
      sort: DEFAULT_PERSISTED_STATE.sort,
      setSort: (sort) => set({ sort }),

      user: DEFAULT_PERSISTED_STATE.user,
      setUser: (user) => set({ user }),
      isGrid: DEFAULT_PERSISTED_STATE.isGrid,
      setIsGrid: (isGrid) => set({ isGrid }),

      selectedBook: DEFAULT_SELECTED_BOOK,
      setSelectedBook: (selectedBook) => set({ selectedBook }),
      bibleVerseHighlights: DEFAULT_PERSISTED_STATE.bibleVerseHighlights,
      toggleBibleVerseHighlights: (references) =>
        set((state) => {
          const normalizedReferences = references.flatMap((reference) => {
            const bookId =
              getCanonicalBookIdByName(reference.bookId) ||
              (typeof reference.bookId === 'string' && reference.bookId.trim().toUpperCase());
            const chapter = toPositiveNumber(reference.chapter);
            const verse = toPositiveNumber(reference.verse);

            if (!bookId || !chapter || !verse) {
              return [];
            }

            return [{ bookId, chapter, verse }];
          });

          if (normalizedReferences.length === 0) {
            return {};
          }

          const shouldRemove = normalizedReferences.every(
            (reference) => state.bibleVerseHighlights[getBibleVerseHighlightKey(reference)],
          );
          const nextHighlights = { ...state.bibleVerseHighlights };

          if (shouldRemove) {
            normalizedReferences.forEach((reference) => {
              delete nextHighlights[getBibleVerseHighlightKey(reference)];
            });
          } else {
            const createdAt = new Date().toISOString();

            normalizedReferences.forEach((reference) => {
              const key = getBibleVerseHighlightKey(reference);

              nextHighlights[key] = {
                ...reference,
                createdAt: nextHighlights[key]?.createdAt ?? createdAt,
              };
            });
          }

          return { bibleVerseHighlights: nextHighlights };
        }),

      currentPlan: DEFAULT_PERSISTED_STATE.currentPlan,
      setCurrentPlan: (currentPlan) => set({ currentPlan }),

      theme: DEFAULT_PERSISTED_STATE.theme,
      setTheme: (theme) => set({ theme }),

      focusedMode: DEFAULT_PERSISTED_STATE.focusedMode,
      updateFocusedMode: (userId, patch) =>
        set((state) => {
          const current = state.focusedMode[userId] ?? DEFAULT_FOCUSED_MODE_SETTINGS;
          const next = { ...current, ...patch };
          if (next.enabled === current.enabled && next.progressId === current.progressId) {
            return state;
          }
          next.revision = current.revision + 1;
          return { focusedMode: { ...state.focusedMode, [userId]: next } };
        }),
      applyRemoteFocusedMode: (userId, remote) =>
        set((state) => {
          const current = state.focusedMode[userId] ?? DEFAULT_FOCUSED_MODE_SETTINGS;
          const unsent = current.revision !== current.syncedRevision;
          if (
            sameFocusedModeValues(current.server, remote) &&
            (unsent || sameFocusedModeValues(current, remote))
          ) {
            return state;
          }
          return {
            focusedMode: {
              ...state.focusedMode,
              // Unsent local edits win; only the server copy is refreshed.
              [userId]: unsent
                ? { ...current, server: remote }
                : { ...current, ...remote, server: remote },
            },
          };
        }),
      markFocusedModeSynced: (userId, revision, sent) =>
        set((state) => {
          const current = state.focusedMode[userId];
          if (!current || current.syncedRevision >= revision) return state;
          return {
            focusedMode: {
              ...state.focusedMode,
              [userId]: {
                ...current,
                syncedRevision: Math.min(revision, current.revision),
                server: sent,
              },
            },
          };
        }),

      pendingInviteSetup: DEFAULT_PERSISTED_STATE.pendingInviteSetup,
      setPendingInviteSetup: (pendingInviteSetup) => set({ pendingInviteSetup }),
      clearPendingInviteSetup: () => set({ pendingInviteSetup: null }),

      pendingBibleVersion: DEFAULT_PERSISTED_STATE.pendingBibleVersion,
      setPendingBibleVersion: (pendingBibleVersion) => set({ pendingBibleVersion }),
      clearPendingBibleVersion: () => set({ pendingBibleVersion: null }),

      version: DEFAULT_PERSISTED_STATE.version,
      setVersion: (version) => set({ version }),
      bibleVersionStates: DEFAULT_PERSISTED_STATE.bibleVersionStates,
      setBibleVersionState: (versionId, patch) =>
        set((state) => ({
          bibleVersionStates: {
            ...state.bibleVersionStates,
            [versionId]: {
              status: 'not_downloaded',
              ...state.bibleVersionStates[versionId],
              ...patch,
            },
          },
        })),
      clearBibleVersionState: (versionId) =>
        set((state) => {
          const nextStates = { ...state.bibleVersionStates };
          delete nextStates[versionId];
          return { bibleVersionStates: nextStates };
        }),
      savedBibleVersions: DEFAULT_PERSISTED_STATE.savedBibleVersions,
      saveBibleVersion: (version) => {
        const metadata = normalizeSavedBibleVersion(version);
        if (!metadata) return;
        if (JSON.stringify(get().savedBibleVersions[metadata.id]) === JSON.stringify(metadata))
          return;
        set((state) => ({
          savedBibleVersions: { ...state.savedBibleVersions, [metadata.id]: metadata },
        }));
      },
      forgetBibleVersion: (versionId) =>
        set((state) => {
          if (!state.savedBibleVersions[versionId]) return state;
          const nextVersions = { ...state.savedBibleVersions };
          delete nextVersions[versionId];
          return { savedBibleVersions: nextVersions };
        }),
    }),
    {
      name: 'app-storage',
      version: 7,
      storage: createJSONStorage(() => AsyncStorage),
      migrate: (persistedState) => migrateAppState(persistedState),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...migrateAppState(persistedState),
      }),
      partialize: partializeAppState,
    },
  ),
);
