import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type AppViewMode = 'boss' | 'expert';

export const VIEW_MODE_STORAGE_KEY = 'salespilot_view_mode';

export function readStoredViewMode(): AppViewMode {
  if (typeof window === 'undefined') return 'boss';
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return raw === 'expert' ? 'expert' : 'boss';
  } catch {
    return 'boss';
  }
}

export function writeStoredViewMode(mode: AppViewMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota errors
  }
}

interface ViewModeContextValue {
  viewMode: AppViewMode;
  isExpertView: boolean;
  setViewMode: (mode: AppViewMode) => void;
}

const ViewModeContext = createContext<ViewModeContextValue>({
  viewMode: 'boss',
  isExpertView: false,
  setViewMode: () => {},
});

export function ViewModeProvider({ children }: { children: ReactNode }) {
  const [viewMode, setViewModeState] = useState<AppViewMode>(() =>
    readStoredViewMode(),
  );

  useEffect(() => {
    writeStoredViewMode(viewMode);
  }, [viewMode]);

  const setViewMode = useCallback((mode: AppViewMode) => {
    setViewModeState(mode);
    writeStoredViewMode(mode);
  }, []);

  const value = useMemo<ViewModeContextValue>(
    () => ({
      viewMode,
      isExpertView: viewMode === 'expert',
      setViewMode,
    }),
    [viewMode, setViewMode],
  );

  return (
    <ViewModeContext.Provider value={value}>{children}</ViewModeContext.Provider>
  );
}

export function useViewMode(): ViewModeContextValue {
  return useContext(ViewModeContext);
}
