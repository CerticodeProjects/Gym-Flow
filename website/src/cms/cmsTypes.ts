export type CmsSectionId =
  | 'navbar'
  | 'hero'
  | 'features'
  | 'ai-coach'
  | 'nutrition'
  | 'testimonials'
  | 'faq'
  | 'contact'
  | 'footer'
  | 'footer-modals'
  | 'exercises';

export interface CmsSectionInfo {
  id: CmsSectionId;
  label: string;
  domId: string;
}

export const CMS_SECTIONS: CmsSectionInfo[] = [
  { id: 'hero', label: 'Hero', domId: 'hero-section' },
  { id: 'features', label: 'Features', domId: 'features' },
  { id: 'ai-coach', label: 'AI Coach', domId: 'ai-coach' },
  { id: 'nutrition', label: 'Nutrition', domId: 'nutrition' },
  { id: 'testimonials', label: 'Testimonials', domId: 'testimonials' },
  { id: 'faq', label: 'FAQ', domId: 'faq' },
  { id: 'contact', label: 'Contact Us', domId: 'contact' },
  { id: 'footer', label: 'Footer', domId: 'download' },
  { id: 'footer-modals', label: 'Footer Modals', domId: 'download' },
  { id: 'exercises', label: 'Exercise Page', domId: 'exercises-screen' },
];

export interface CmsBlockStyle {
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  textAlign?: 'left' | 'center' | 'right';
  x?: number;
  y?: number;
  maxWidth?: number;
  scale?: number;
  width?: number;
  height?: number;
  borderRadius?: number;
  objectFit?: 'cover' | 'contain';
  hidden?: boolean;
}

export interface CmsBlockOverride {
  type: 'text' | 'image';
  text?: string;
  linkUrl?: string;
  imageUrl?: string;
  alt?: string;
  style?: CmsBlockStyle;
}

export type CmsContentMap = Record<string, CmsBlockOverride>;

export interface CmsElementMeta {
  id: string;
  label: string;
  section: CmsSectionId;
  type: 'text' | 'image';
  defaultText?: string;
  defaultHref?: string;
  defaultImageUrl?: string;
}

export interface CmsComputedMetrics {
  fontSize: number;
  fontWeight: number;
  color: string;
  textAlign: 'left' | 'center' | 'right';
  width: number;
  height: number;
}

export interface CmsSelectedPayload {
  id: string;
  meta: CmsElementMeta;
  computed: CmsComputedMetrics;
}

export type CmsMessage =
  | { type: 'CMS_READY' }
  | { type: 'CMS_SYNC_CONTENT'; content: CmsContentMap; showHidden?: boolean }
  | { type: 'CMS_SELECT_ELEMENT'; payload: CmsSelectedPayload | null }
  | { type: 'CMS_FOCUS_ELEMENT'; id: string | null }
  | {
      type: 'CMS_PATCH_BLOCK';
      id: string;
      blockType: 'text' | 'image';
      patch: Partial<CmsBlockOverride>;
      commitHistory?: boolean;
    }
  | { type: 'CMS_RESET_BLOCK'; id: string }
  | { type: 'CMS_REQUEST_IMAGE_UPLOAD'; id: string }
  | { type: 'CMS_SCROLL_TO_SECTION'; sectionId: CmsSectionId }
  | { type: 'CMS_REGISTER_ELEMENTS'; elements: CmsElementMeta[] }
  | { type: 'CMS_SHORTCUT'; action: 'undo' | 'redo' | 'save' };
