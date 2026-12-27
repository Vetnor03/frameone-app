export async function GET() {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null,{status:404});
  const res = await fetch('https://www.spleis.no/project/535238', {cache:'no-store',signal:AbortSignal.timeout(8000)});
  const html = await res.text();
  const body = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\s+/g,' ').replace(/\s+/g,' ');
  return Response.json({status:res.status,length:html.length, title:body.includes('RE:MIND Art'),stats:body.match(/.{0,55}(?:givere|150 000|dager igjen|samlet inn|kr av).{0,50}/gi)?.slice(0,6),progress:html.match(/<progress[^>]*>/gi)?.slice(0,2)});
}
