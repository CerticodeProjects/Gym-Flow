import { adminStorage } from '../services/adminStorage';
import { API_BASE_URL } from './apiConfig';
import type { CmsContentMap } from '../cms/cmsTypes';

const API_BASE = API_BASE_URL;
const PUBLIC_CACHE_KEY = 'gymflow_site_content_published_v1';

export interface AdminCmsStateResponse {
  success: boolean;
  page_key: string;
  draft: CmsContentMap;
  published: CmsContentMap;
  has_unpublished_changes: boolean;
  published_at: string | null;
  updated_at: string | null;
}

function authHeaders(isJson = true): Record<string, string> {
  const token = adminStorage.getAuthSession().token;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (isJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function getCachedPublicSiteContent(): CmsContentMap {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function setCachedPublicSiteContent(content: CmsContentMap): void {
  try {
    localStorage.setItem(PUBLIC_CACHE_KEY, JSON.stringify(content));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchPublicSiteContent(): Promise<CmsContentMap> {
  try {
    const res = await fetch(`${API_BASE}/site-content?page=home`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return getCachedPublicSiteContent();
    const data = await res.json();
    const content =
      data?.content && typeof data.content === 'object' && !Array.isArray(data.content)
        ? (data.content as CmsContentMap)
        : {};
    setCachedPublicSiteContent(content);
    return content;
  } catch {
    return getCachedPublicSiteContent();
  }
}

export async function fetchAdminCms(): Promise<AdminCmsStateResponse> {
  const res = await fetch(`${API_BASE}/admin/cms?page=home`, {
    headers: authHeaders(false),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to load Content Management state.');
  }
  return {
    ...data,
    draft: data.draft && !Array.isArray(data.draft) ? data.draft : {},
    published: data.published && !Array.isArray(data.published) ? data.published : {},
  };
}

export async function saveAdminCmsDraft(content: CmsContentMap): Promise<AdminCmsStateResponse> {
  const res = await fetch(`${API_BASE}/admin/cms/draft`, {
    method: 'PUT',
    headers: authHeaders(true),
    body: JSON.stringify({ page_key: 'home', content }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to save draft.');
  }
  return {
    ...data,
    draft: data.draft && !Array.isArray(data.draft) ? data.draft : {},
    published: data.published && !Array.isArray(data.published) ? data.published : {},
  };
}

export async function publishAdminCms(content?: CmsContentMap): Promise<AdminCmsStateResponse> {
  const res = await fetch(`${API_BASE}/admin/cms/publish`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify(content ? { page_key: 'home', content } : { page_key: 'home' }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to publish changes.');
  }
  const normalizedPublished =
    data.published && !Array.isArray(data.published) ? data.published : {};
  setCachedPublicSiteContent(normalizedPublished);
  return {
    ...data,
    draft: data.draft && !Array.isArray(data.draft) ? data.draft : {},
    published: normalizedPublished,
  };
}

export async function resetAdminCms(
  scope: 'discard_draft' | 'defaults',
  publish = false
): Promise<AdminCmsStateResponse> {
  const res = await fetch(`${API_BASE}/admin/cms/reset`, {
    method: 'POST',
    headers: authHeaders(true),
    body: JSON.stringify({ page_key: 'home', scope, publish }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || 'Failed to reset content.');
  }
  const normalizedPublished =
    data.published && !Array.isArray(data.published) ? data.published : {};
  setCachedPublicSiteContent(normalizedPublished);
  return {
    ...data,
    draft: data.draft && !Array.isArray(data.draft) ? data.draft : {},
    published: normalizedPublished,
  };
}

export async function uploadCmsImage(file: File): Promise<{ url: string; path: string }> {
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch(`${API_BASE}/admin/cms/upload`, {
    method: 'POST',
    headers: authHeaders(false),
    body: formData,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success || !data?.url) {
    throw new Error(data?.message || 'Image upload failed. Use PNG, JPG, WEBP, GIF, or SVG under 8MB.');
  }
  return { url: data.url, path: data.path };
}
