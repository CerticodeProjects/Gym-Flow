const rawEnvApiUrl =
  typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL
    ? String((import.meta as any).env.VITE_API_URL).trim().replace(/\/+$/, '')
    : '';

function resolveDefaultApiBase(): string {
  if (rawEnvApiUrl) return rawEnvApiUrl;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:8000/api/v1';
    }
    console.warn(
      '[GymFlow] VITE_API_URL is not set; defaulting API requests to same-origin /api/v1. Set VITE_API_URL before running `npm run build` if the Laravel backend is hosted on another domain or subdomain.'
    );
  }
  return '/api/v1';
}

export const API_BASE_URL = resolveDefaultApiBase();

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}
