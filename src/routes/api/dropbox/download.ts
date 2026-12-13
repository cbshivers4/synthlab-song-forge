import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
export const Route = createFileRoute('/api/dropbox/download')({ server: { handlers: { POST: async ({request}) => {
  const auth = request.headers.get('Authorization');
  if (!auth?.startsWith('Bearer ')) return new Response('Sign in to import from Dropbox.', {status:401});
  const token = auth.slice(7);
  const { createClient } = await import('@supabase/supabase-js');
  const key = process.env['SUPABASE_PUBLISHABLE_KEY']; const url = process.env['SUPABASE_URL'];
  if (!key || !url) return new Response('Account access unavailable.', {status:503});
  const client = createClient(url, key, { auth: {persistSession:false, autoRefreshToken:false}, global: { fetch: (input, init) => {
    const h = new Headers(init?.headers); if (key.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization'); h.set('apikey',key); return fetch(input,{...init,headers:h});
  } } });
  const {data, error} = await client.auth.getClaims(token);
  if (error || !data?.claims.sub) return new Response('Sign in to import from Dropbox.', {status:401});
  const parsed = z.object({id:z.string().regex(/^id:[\w-]+$/).max(300)}).safeParse(await request.json().catch(()=>null));
  if (!parsed.success) return new Response('Choose a Dropbox file.', {status:400});
  try { return await (await import('@/lib/dropbox/api.server')).downloadDropbox(data.claims.sub, parsed.data.id); }
  catch { return new Response('Dropbox could not download this file. Try again.', {status:502}); }
} } } });
