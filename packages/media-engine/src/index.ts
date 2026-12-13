export type MediaProvider = 'zoom'|'youtube';
export function validateMediaUrl(raw:string, provider:MediaProvider): string | null {
 try { const u=new URL(raw); if(u.protocol!=='https:'||u.username||u.password||u.port) return null;
 const h=u.hostname.toLowerCase();
 if(provider==='zoom' && (h==='zoom.us'||h.endsWith('.zoom.us')||h==='zoom.com'||h.endsWith('.zoom.com')) && /^\/(j|my|w)\//.test(u.pathname)) return u.toString();
 if(provider==='youtube' && (h==='youtube.com'||h==='www.youtube.com'||h==='m.youtube.com'||h==='youtu.be') && ((h==='youtu.be'&&/^\/[\w-]{11}$/.test(u.pathname))||(u.pathname==='/watch'&&/^[\w-]{11}$/.test(u.searchParams.get('v')??''))||/^\/(live|shorts)\/[\w-]{11}$/.test(u.pathname))) return u.toString();
 return null; } catch {return null;}
}
