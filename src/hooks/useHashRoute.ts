import { useCallback, useEffect, useState } from 'react';
import type { RouteTabId } from '../types/salespilot';

export const VALID_ROUTES: readonly RouteTabId[] = [
  'brain',
  'command',
  'agents',
  'tools',
  'reports',
  'architecture',
] as const;

const DEFAULT_ROUTE: RouteTabId = 'brain';

function parseHashRoute(hash: string): RouteTabId {
  const cleaned = hash.replace(/^#\/?/, '').split(/[?#]/)[0].trim();
  if ((VALID_ROUTES as readonly string[]).includes(cleaned)) {
    return cleaned as RouteTabId;
  }
  return DEFAULT_ROUTE;
}

export function useHashRoute(): {
  activeTab: RouteTabId;
  navigate: (tab: RouteTabId) => void;
} {
  const [activeTab, setActiveTab] = useState<RouteTabId>(() => {
    if (typeof window === 'undefined') {
      return DEFAULT_ROUTE;
    }
    return parseHashRoute(window.location.hash);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!window.location.hash || window.location.hash === '#') {
      window.location.hash = `#/${DEFAULT_ROUTE}`;
    }

    const handleHashChange = () => {
      setActiveTab(parseHashRoute(window.location.hash));
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((tab: RouteTabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const targetHash = `#/${tab}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  return { activeTab, navigate };
}
