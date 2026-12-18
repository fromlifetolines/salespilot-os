import { getSupabaseRuntimeConfig } from './supabaseAdapter';

export interface SupabaseAuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // Unix timestamp in seconds
  userId: string;
  email: string;
}

export interface AuthActionResult {
  ok: boolean;
  session?: SupabaseAuthSession;
  errorMessage?: string;
}

const AUTH_STORAGE_KEY = 'salespilot_os_supabase_auth_v1';

interface GoTrueTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: {
    id?: string;
    email?: string;
  };
  error_description?: string;
  msg?: string;
  message?: string;
}

function saveSession(session: SupabaseAuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage access restrictions
  }
}

export function loadStoredAuthSession(): SupabaseAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseAuthSession>;
    if (
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string' &&
      typeof parsed.expiresAt === 'number' &&
      typeof parsed.email === 'string'
    ) {
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
        expiresAt: parsed.expiresAt,
        userId: parsed.userId ?? '',
        email: parsed.email,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function mapLoginErrorMessage(status: number, rawDetail: string): string {
  const lower = rawDetail.toLowerCase();
  if (
    status === 400 ||
    status === 401 ||
    lower.includes('invalid login credentials') ||
    lower.includes('invalid_grant')
  ) {
    return '登入失敗，帳號或密碼不正確，請確認後重試。';
  }
  if (lower.includes('email not confirmed')) {
    return '登入失敗，此信箱尚未完成驗證，請於 Supabase 後台確認使用者狀態後重試。';
  }
  if (status === 429) {
    return '登入失敗，短時間內嘗試次數過多，請稍候 1 分鐘後再試。';
  }
  return '登入失敗，驗證服務暫時無法完成請求，請稍後重試或檢查連線設定。';
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<AuthActionResult> {
  const config = getSupabaseRuntimeConfig();
  if (!config.canAuthenticate) {
    return {
      ok: false,
      errorMessage:
        config.configError ??
        '登入失敗，目前環境尚未設定雲端驗證位址，請確認環境變數設定後重試。',
    };
  }

  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    return {
      ok: false,
      errorMessage: '登入失敗，未填寫完整的信箱與密碼，請輸入兩個欄位後重試。',
    };
  }

  try {
    const res = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: trimmedEmail, password }),
    });

    const data = (await res.json().catch(() => ({}))) as GoTrueTokenResponse;
    if (!res.ok || !data.access_token || !data.refresh_token) {
      const detail = data.error_description ?? data.msg ?? data.message ?? '';
      return {
        ok: false,
        errorMessage: mapLoginErrorMessage(res.status, detail),
      };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const session: SupabaseAuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_at ?? nowSec + (data.expires_in ?? 3600),
      userId: data.user?.id ?? '',
      email: data.user?.email ?? trimmedEmail,
    };

    saveSession(session);
    return { ok: true, session };
  } catch {
    return {
      ok: false,
      errorMessage: '登入失敗，無法連線至驗證伺服器，請檢查網路狀態後重試。',
    };
  }
}

export async function ensureFreshAuthSession(
  current: SupabaseAuthSession | null,
): Promise<SupabaseAuthSession | null> {
  if (!current) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (current.expiresAt - nowSec > 120) {
    return current;
  }

  const config = getSupabaseRuntimeConfig();
  if (!config.canAuthenticate) {
    saveSession(null);
    return null;
  }

  try {
    const res = await fetch(`${config.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: current.refreshToken }),
    });
    const data = (await res.json().catch(() => ({}))) as GoTrueTokenResponse;
    if (!res.ok || !data.access_token || !data.refresh_token) {
      saveSession(null);
      return null;
    }

    const refreshed: SupabaseAuthSession = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: data.expires_at ?? nowSec + (data.expires_in ?? 3600),
      userId: data.user?.id ?? current.userId,
      email: data.user?.email ?? current.email,
    };
    saveSession(refreshed);
    return refreshed;
  } catch {
    saveSession(null);
    return null;
  }
}

export async function signOutSupabase(current: SupabaseAuthSession | null): Promise<void> {
  const config = getSupabaseRuntimeConfig();
  saveSession(null);
  if (!current || !config.canAuthenticate) return;

  try {
    await fetch(`${config.url}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${current.accessToken}`,
      },
    });
  } catch {
    // Session already cleared locally
  }
}
