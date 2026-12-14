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
  }
  return '/api/v1';
}

export const API_BASE_URL = resolveDefaultApiBase();

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${cleanPath}`;
}
