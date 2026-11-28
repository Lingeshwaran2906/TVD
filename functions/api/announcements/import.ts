import { hasAdminSession, json, unauthorized } from '../_shared/auth';
import type { Env } from '../_shared/auth';

interface LegacyAnnouncement {
  id?: unknown;
  titleEn?: unknown;
  titleTa?: unknown;
  bodyEn?: unknown;
  bodyTa?: unknown;
  date?: unknown;
  priority?: unknown;
  active?: unknown;
}

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();

  let body: { announcements?: unknown };
  try {
    body = await request.json() as { announcements?: unknown };
  } catch {
    return json({ error: 'Invalid import payload.' }, 400);
  }

  if (!Array.isArray(body.announcements) || body.announcements.length > 100) {
    return json({ error: 'Import must contain an array of at most 100 announcements.' }, 400);
  }

  let imported = 0;
  try {
    for (const item of body.announcements as LegacyAnnouncement[]) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.slice(0, 100) : '';
      const titleEn = typeof item.titleEn === 'string' ? item.titleEn.trim() : '';
      const bodyEn = typeof item.bodyEn === 'string' ? item.bodyEn.trim() : '';
      if (!id || !titleEn || !bodyEn) continue;

      const titleTa = typeof item.titleTa === 'string' ? item.titleTa.trim() : titleEn;
      const bodyTa = typeof item.bodyTa === 'string' ? item.bodyTa.trim() : bodyEn;
      const date = typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
        ? item.date
        : new Date().toISOString().slice(0, 10);
      const priority = item.priority === 'urgent' ? 'urgent' : 'normal';
      const active = item.active === false ? 0 : 1;

      const result = await env.TVD_DB.prepare(
        'INSERT OR IGNORE INTO announcements (id, title_en, title_ta, body_en, body_ta, date, priority, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).bind(id, titleEn.slice(0, 180), titleTa.slice(0, 180), bodyEn.slice(0, 5000), bodyTa.slice(0, 5000), date, priority, active).run();
      if (result.success) imported += 1;
    }
    return json({ success: true, imported });
  } catch {
    return json({ error: 'Legacy announcement import failed.' }, 503);
  }
};
