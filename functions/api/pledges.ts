import { hasAdminSession, json, unauthorized } from './_shared/auth';
import type { Env } from './_shared/auth';
import { enforceRateLimit, rateLimited } from './_shared/rateLimit';

type PledgeStatus = 'pending' | 'reviewed' | 'closed';

interface PledgeRow {
  id: string;
  ref_code: string;
  donor_name: string;
  email: string;
  phone: string | null;
  city: string | null;
  category: string;
  amount: number;
  notes: string | null;
  status: PledgeStatus;
  created_at: string;
}

function toPledge(row: PledgeRow) {
  return {
    id: row.id,
    refCode: row.ref_code,
    donorName: row.donor_name,
    email: row.email,
    phone: row.phone || undefined,
    city: row.city || undefined,
    category: row.category,
    amount: row.amount,
    notes: row.notes || undefined,
    status: row.status,
    createdAt: row.created_at,
  };
}

const allowedCategories = new Set(['annadhanam', 'sanctum', 'nithyapooja', 'goshala']);

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();
  try {
    const result = await env.TVD_DB.prepare(
      'SELECT id, ref_code, donor_name, email, phone, city, category, amount, notes, status, created_at FROM donation_pledges ORDER BY created_at DESC LIMIT 500',
    ).all<PledgeRow>();
    return json((result.results || []).map(toPledge));
  } catch {
    return json({ error: 'Donation pledge records are unavailable. Apply migration 0002 first.' }, 503);
  }
};

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ error: 'Cross-origin requests are not allowed.' }, 403);
  }
  if (!request.headers.get('Content-Type')?.toLowerCase().includes('application/json')) {
    return json({ error: 'Content-Type must be application/json.' }, 415);
  }

  let rate;
  try {
    rate = await enforceRateLimit(request, env, 'public-pledge', 3, 60 * 60);
  } catch {
    return json({ error: 'Offering registration is temporarily unavailable. Please try again later.' }, 503);
  }
  if (!rate.allowed) return rateLimited(rate.retryAfterSeconds);

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }

  // Honeypot field: real visitors leave this hidden field empty.
  if (typeof body.website === 'string' && body.website.trim()) {
    return json({ error: 'Unable to process this request.' }, 400);
  }

  const donorName = typeof body.donorName === 'string' ? body.donorName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const amount = Number(body.amount);
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  if (!donorName || donorName.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return json({ error: 'Please provide a valid name and email address.' }, 400);
  }
  if (!allowedCategories.has(category) || !Number.isSafeInteger(amount) || amount < 100 || amount > 10000000) {
    return json({ error: 'Choose a valid offering category and an amount between ₹100 and ₹1,00,00,000.' }, 400);
  }
  if (phone.length > 30 || city.length > 100 || notes.length > 500) {
    return json({ error: 'One or more optional fields exceed the allowed length.' }, 400);
  }

  const id = crypto.randomUUID();
  const refCode = `TVD-DON-${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  try {
    const result = await env.TVD_DB.prepare(
      'INSERT INTO donation_pledges (id, ref_code, donor_name, email, phone, city, category, amount, notes, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    ).bind(id, refCode, donorName, email, phone || null, city || null, category, amount, notes || null, 'pending').run();
    if (!result.success) return json({ error: 'Could not save your pledge. Please try again.' }, 503);
    return json({
      pledge: { id, refCode, donorName, email, phone: phone || undefined, city: city || undefined, category, amount, notes: notes || undefined, status: 'pending', createdAt: new Date().toISOString() },
    }, 201);
  } catch {
    return json({ error: 'Could not save your pledge. Please try again.' }, 503);
  }
};

export const onRequestPatch = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!(await hasAdminSession(request, env))) return unauthorized();
  let body: { id?: unknown; status?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }
  const id = typeof body.id === 'string' ? body.id : '';
  const status = body.status;
  if (!id || id.length > 100 || !['pending', 'reviewed', 'closed'].includes(String(status))) {
    return json({ error: 'A valid pledge ID and status are required.' }, 400);
  }
  try {
    const result = await env.TVD_DB.prepare(
      'UPDATE donation_pledges SET status = ? WHERE id = ?',
    ).bind(status as PledgeStatus, id).run();
    if (!result.success) return json({ error: 'Could not update pledge status.' }, 503);
    return json({ success: true });
  } catch {
    return json({ error: 'Could not update pledge status.' }, 503);
  }
};
