import { hasAdminSession, json, unauthorized } from './_shared/auth';
import type { Env } from './_shared/auth';
import type { AnnouncementRow } from './_shared/announcements';

export const onRequestGet = async ({ env }: { env: Env }): Promise<Response> => {
  try {
    const result = await env.TVD_DB.prepare(
      'SELECT id, title_en, title_ta, body_en, body_ta, date, priority, active FROM announcements ORDER BY created_at DESC, date DESC',
    ).all<AnnouncementRow>();

    return json((result.results || []).map((row) => ({
      id: row.id,
      titleEn: row.title_en,
      titleTa: row.title_ta,
      bodyEn: row.body_en,
      bodyTa: row.body_ta,
      date: row.date,
      priority: row.priority,
      active: Boolean(row.active),
    })));
  } catch (error) {
    return json({ error: 'Announcements database is unavailable.' }, 503);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();

  let body: { titleEn?: unknown; titleTa?: unknown; bodyEn?: unknown; bodyTa?: unknown; priority?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : '';
  const bodyEn = typeof body.bodyEn === 'string' ? body.bodyEn.trim() : '';
  const titleTa = typeof body.titleTa === 'string' ? body.titleTa.trim() : titleEn;
  const bodyTa = typeof body.bodyTa === 'string' ? body.bodyTa.trim() : bodyEn;
  const priority = body.priority === 'urgent' ? 'urgent' : body.priority === 'normal' ? 'normal' : null;

  if (!titleEn || !bodyEn || !priority || titleEn.length > 180 || titleTa.length > 180 || bodyEn.length > 5000 || bodyTa.length > 5000) {
    return json({ error: 'Please provide valid announcement titles, content and priority.' }, 400);
  }

  const announcement = {
    id: crypto.randomUUID(),
    titleEn,
    titleTa: titleTa || titleEn,
    bodyEn,
    bodyTa: bodyTa || bodyEn,
    date: new Date().toISOString().slice(0, 10),
    priority,
    active: true,
  };

  try {
    const result = await env.TVD_DB.prepare(
      'INSERT INTO announcements (id, title_en, title_ta, body_en, body_ta, date, priority, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
    ).bind(announcement.id, announcement.titleEn, announcement.titleTa, announcement.bodyEn, announcement.bodyTa, announcement.date, announcement.priority).run();
    if (!result.success) return json({ error: 'Could not save announcement. Please try again.' }, 503);

    return json(announcement, 201);
  } catch {
    return json({ error: 'Could not save announcement. Please try again.' }, 503);
  }
};

export const onRequestDelete = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();

  const id = new URL(request.url).searchParams.get('id');
  if (!id || id.length > 100) return json({ error: 'A valid announcement ID is required.' }, 400);

  try {
    const result = await env.TVD_DB.prepare('DELETE FROM announcements WHERE id = ?').bind(id).run();
    if (!result.success) return json({ error: 'Could not delete announcement.' }, 503);
    return json({ success: true });
  } catch {
    return json({ error: 'Could not delete announcement.' }, 503);
  }
};


export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();

  const id = new URL(request.url).searchParams.get('id');
  if (!id || id.length > 100) return json({ error: 'A valid announcement ID is required.' }, 400);

  let body: { active?: unknown; priority?: unknown; titleEn?: unknown; titleTa?: unknown; bodyEn?: unknown; bodyTa?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  const fields: string[] = [];
  const values: unknown[] = [];
  if (typeof body.active === 'boolean') { fields.push('active = ?'); values.push(body.active ? 1 : 0); }
  if (body.priority === 'normal' || body.priority === 'urgent') { fields.push('priority = ?'); values.push(body.priority); }
  for (const [key, column, max] of [
    ['titleEn', 'title_en', 180], ['titleTa', 'title_ta', 180],
    ['bodyEn', 'body_en', 5000], ['bodyTa', 'body_ta', 5000],
  ] as const) {
    const value = body[key];
    if (typeof value === 'string' && value.trim()) {
      if (value.trim().length > max) return json({ error: 'Announcement content exceeds the allowed length.' }, 400);
      fields.push(column + ' = ?');
      values.push(value.trim());
    }
  }
  if (fields.length === 0) return json({ error: 'No valid announcement changes were supplied.' }, 400);

  try {
    const result = await env.TVD_DB.prepare(
      `UPDATE announcements SET ${fields.join(', ')} WHERE id = ?`,
    ).bind(...values, id).run();
    if (!result.success) return json({ error: 'Could not update announcement.' }, 503);
    return json({ success: true });
  } catch {
    return json({ error: 'Could not update announcement.' }, 503);
  }
};
