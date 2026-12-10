// Requests go through the Next.js rewrite in next.config.ts (/api -> backend),
// so the httpOnly auth cookie is same-origin.
const API_BASE = '/api';

async function request(path: string, init?: RequestInit, fallbackError = 'Request failed') {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const header = Number(res.headers.get('Retry-After'));
    const retryAfter = typeof data.retryAfter === 'number' ? data.retryAfter : Number.isFinite(header) && header > 0 ? header : undefined;
    throw new ApiError(data.message || fallbackError, res.status, data.code, retryAfter);
  }
  return data;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export const isUnverifiedError = (err: unknown) => err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED';

export type User = { id: number; email: string; name: string | null; hasPassword?: boolean; emailVerified?: boolean };

// --- auth
export const registerUser = (email: string, password: string, name?: string): Promise<{ user: User }> =>
  request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password, name }) }, 'Failed to create account');

export const loginUser = (email: string, password: string): Promise<{ user: User }> =>
  request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, 'Failed to sign in');

export const loginWithGoogle = (idToken: string): Promise<{ user: User }> =>
  request('/auth/google', { method: 'POST', body: JSON.stringify({ idToken }) }, 'Google sign-in failed');

export const getCurrentUser = (): Promise<{ user: User }> => request('/auth/me');

export const logoutUser = () => request('/auth/logout', { method: 'POST' });

export const updateProfile = (name: string): Promise<{ user: User }> =>
  request('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) }, 'Failed to update profile');

export const changePassword = (currentPassword: string | undefined, newPassword: string) =>
  request('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }, 'Failed to change password');

export const deleteAccount = (password?: string) =>
  request('/auth/me', { method: 'DELETE', body: JSON.stringify({ password }) }, 'Failed to delete account');

export const forgotPassword = (email: string) =>
  request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }, 'Failed to send reset link');

export const resetPassword = (token: string, password: string): Promise<{ user: User }> =>
  request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }, 'Failed to reset password');

export const verifyEmail = (token: string): Promise<{ user: User }> =>
  request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }) }, 'Failed to confirm email');

export const resendVerification = (): Promise<{ message: string }> =>
  request('/auth/resend-verification', { method: 'POST' }, 'Failed to send confirmation email');

// --- dev inbox (only answers locally when the backend has no SMTP server configured)
export type DevMail = { id: number; to: string; subject: string; text: string; html: string; sentAt: string };

export const getDevMail = (): Promise<{ data: DevMail[] }> =>
  request('/dev/mail', { cache: 'no-store' }, 'Dev inbox unavailable');

// --- links
export const shortenUrl = (originalUrl: string, customAlias?: string, expiresAt?: string | null) =>
  request('/shorten', { method: 'POST', body: JSON.stringify({ originalUrl, customAlias, expiresAt }) }, 'Failed to shorten URL');

export type LinkStatus = 'active' | 'disabled' | 'expired';
export type LinkFilter = 'all' | LinkStatus;
export type LinkSort = 'newest' | 'oldest' | 'clicks' | 'recent' | 'alias';

export type LinkItem = {
  id: number;
  shortCode: string;
  originalUrl: string;
  createdAt: string;
  expiresAt: string | null;
  enabled: boolean;
  status: LinkStatus;
  clickCount: number;
  lastClick: string | null;
};

export type LinkSummary = { links: number; clicks: number; active: number; disabled: number; expired: number };

export type LinkPage = { data: LinkItem[]; page: number; pageSize: number; total: number; summary: LinkSummary };

export type LinkQuery = { q?: string; status?: LinkFilter; sort?: LinkSort; page?: number; pageSize?: number };

export const getUrls = (query: LinkQuery = {}): Promise<LinkPage> => {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') params.set(k, String(v));
  const qs = params.toString();
  return request(`/urls${qs ? `?${qs}` : ''}`, undefined, 'Failed to fetch URLs');
};

export type LinkPatch = { originalUrl?: string; enabled?: boolean; expiresAt?: string | null };

export const updateUrl = (id: number, patch: LinkPatch): Promise<{ data: LinkItem }> =>
  request(`/urls/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }, 'Failed to update link');

export const deleteUrl = (id: number) => request(`/urls/${id}`, { method: 'DELETE' }, 'Failed to delete URL');

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d' | 'all';

export type Counted = { name: string; count: number };

export type AnalyticsStats = {
  range: AnalyticsRange;
  bucket: 'hour' | 'day';
  totalClicks: number;
  lastClick: string | null;
  rangeClicks: number;
  previousClicks: number | null;
  uniqueVisitors: number;
  timeseries: { t: string; clicks: number }[];
  referrers: Counted[];
  browsers: Counted[];
  systems: Counted[];
  devices: Counted[];
  countries: { code: string; name: string; count: number }[];
  unknownCountry: number;
};

export type AnalyticsData = AnalyticsStats & {
  shortCode: string;
  originalUrl: string;
  createdAt: string;
  enabled: boolean;
  expiresAt: string | null;
};

export type OverviewData = AnalyticsStats & {
  linkCount: number;
  topLinks: { shortCode: string; originalUrl: string; count: number }[];
};

export const getOverview = (range: AnalyticsRange = '7d'): Promise<{ data: OverviewData }> =>
  request(`/analytics?range=${range}`, undefined, 'Failed to fetch analytics');

export type ClickRow = {
  id: number;
  clickedAt: string;
  ip: string | null;
  country: { code: string; name: string } | null;
  browser: string;
  os: string;
  device: string;
  referrer: string | null;
};

export type ClickLogData = { page: number; pageSize: number; total: number; clicks: ClickRow[] };

export const getAnalytics = (shortCode: string, range: AnalyticsRange = '7d'): Promise<{ data: AnalyticsData }> =>
  request(`/analytics/${encodeURIComponent(shortCode)}?range=${range}`, undefined, 'Failed to fetch analytics');

export const getClicks = (shortCode: string, page: number, pageSize = 15): Promise<{ data: ClickLogData }> =>
  request(`/analytics/${encodeURIComponent(shortCode)}/clicks?page=${page}&pageSize=${pageSize}`, undefined, 'Failed to fetch clicks');

export const clicksCsvUrl = (shortCode: string) => `${API_BASE}/analytics/${encodeURIComponent(shortCode)}/export.csv`;
