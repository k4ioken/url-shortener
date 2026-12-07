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
  if (!res.ok) throw new Error(data.message || fallbackError);
  return data;
}

export type User = { id: number; email: string; name: string | null; hasPassword?: boolean };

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

// --- links
export const shortenUrl = (originalUrl: string, customAlias?: string) =>
  request('/shorten', { method: 'POST', body: JSON.stringify({ originalUrl, customAlias }) }, 'Failed to shorten URL');

export const getUrls = () => request('/urls', undefined, 'Failed to fetch URLs');

export const deleteUrl = (id: number) => request(`/urls/${id}`, { method: 'DELETE' }, 'Failed to delete URL');

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d' | 'all';

export type Counted = { name: string; count: number };

export type AnalyticsData = {
  shortCode: string;
  originalUrl: string;
  createdAt: string;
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
