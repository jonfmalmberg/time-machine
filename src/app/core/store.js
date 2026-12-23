/* Small things remembered in this browser, and the page's own switches. */
import { signal, effect } from '@preact/signals';
export function get(k, d){ try{ const v = localStorage.getItem('wmtm.' + k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } }
export function put(k, v){ try{ v === undefined ? localStorage.removeItem('wmtm.' + k) : localStorage.setItem('wmtm.' + k, JSON.stringify(v)); }catch(e){} }
export function saved(k, d){ const s = signal(get(k, d)); let first = true; effect(() => { const v = s.value; if(first){ first = false; return; } put(k, v); }); return s; }

export const theme = saved('theme', 'auto');           // auto, light, dark
export const service = saved('service', 'apple');      // where "listen in full" goes first
export const year = saved('year', 1985);               // the year on the dial, shared by the globe and the places
export const born = saved('born', 0);
export const loved = saved('loved', {});               // song id -> time
export const rooms = saved('rooms', []);               // playlists opened on this device: {id, title, for, art[], n, at, mine}
export const seen = saved('seen', {});                 // one-time notices already shown

const mq = matchMedia('(prefers-color-scheme:dark)'), dark = signal(mq.matches);
mq.addEventListener('change', e => { dark.value = e.matches; });
export const isDark = () => theme.value === 'dark' || (theme.value === 'auto' && dark.value);
effect(() => { const d = isDark(); document.documentElement.dataset.theme = d ? 'dark' : 'light'; for(const m of document.querySelectorAll('meta[name=theme-color]')) m.content = d ? '#0c0b0d' : '#f6f4ef'; });

export const toastMsg = signal(null); let tt = 0;
export function toast(t){ toastMsg.value = { t, k: Date.now() }; clearTimeout(tt); tt = setTimeout(() => { toastMsg.value = null; }, 2600); }
export function love(s){ const L = { ...loved.value }; if(L[s.id]) delete L[s.id]; else L[s.id] = { at: Date.now(), t: s.title, a: s.artist, art: s.art }; loved.value = L; return !!L[s.id]; }
export function remember(r){ const L = rooms.value.filter(x => x.id !== r.id), old = rooms.value.find(x => x.id === r.id) || {}; rooms.value = [{ ...old, ...r, at: Date.now() }, ...L].slice(0, 200); }
export const fmtYear = y => y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y);
export const plural = (n, a, b = a + 's') => `${n.toLocaleString('en')} ${n === 1 ? a : b}`;
export const ago = t => { const s = (Date.now() - t) / 1000; if(s < 90) return 'just now'; if(s < 5400) return Math.round(s / 60) + ' min ago'; if(s < 129600) return Math.round(s / 3600) + ' h ago'; const d = Math.round(s / 86400); return d < 14 ? d + ' days ago' : new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
export async function copy(text, said = 'Copied'){ try{ await navigator.clipboard.writeText(text); toast(said); return true; }catch(e){ const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); let ok = false; try{ ok = document.execCommand('copy'); }catch(e2){} t.remove(); toast(ok ? said : 'Could not copy'); return ok; } }
export async function share(url, title){ if(navigator.share && matchMedia('(pointer:coarse)').matches){ try{ await navigator.share({ url, title }); return; }catch(e){ if(e.name === 'AbortError') return; } } copy(url, 'Link copied'); }
