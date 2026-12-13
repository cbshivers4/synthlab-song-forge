import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/api/public/dropbox/callback')({ server: { handlers: { GET: async ({request}) => {
  const url = new URL(request.url);
  let success = false;
  try {
    const { finishDropbox } = await import('@/lib/dropbox/api.server');
    success = await finishDropbox(url.searchParams.get('state') ?? '', url.searchParams.get('code'), url.origin);
  } catch { console.error('Dropbox connection could not be completed.'); }
  // Only a non-sensitive outcome leaves this endpoint; no code/token/state is echoed.
  const message = JSON.stringify({ type: 'synclabDropboxComplete', success });
  const html = `<!doctype html><html><head><meta name="referrer" content="no-referrer"><title>Dropbox connection</title></head><body><p>${success ? 'Dropbox connected. Return to SYNCLAB.' : 'Dropbox was not connected. Return to SYNCLAB and try again.'}</p><script>history.replaceState(null,'',location.pathname);if(window.opener){window.opener.postMessage(${message},location.origin);window.close();}</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' } });
} } } });
