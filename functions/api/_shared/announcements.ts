export { Env, hasAdminSession, json, unauthorized } from './auth';

export interface AnnouncementRow {
  id: string;
  title_en: string;
  title_ta: string;
  body_en: string;
  body_ta: string;
  date: string;
  priority: 'normal' | 'urgent';
  active: number;
}
