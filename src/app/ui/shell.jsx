/* The frame around every screen: the dock on a phone, the sidebar on a desktop. */
import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import { at } from '../core/router.js';
import { Icon, Mark } from './icons.jsx';
import { Mini, NowPlaying } from './player.jsx';
import { Whole } from './whole.jsx';
import { SheetHost, MenuHost, ToastHost, Mosaic } from './kit.jsx';
import { user, profile, isOwner, initials } from '../core/account.js';
import { friends, fresh } from '../core/friends.js';
import { followed, get, loved, plural, rooms } from '../core/store.js';
import * as P from '../core/player.js';

const TABS = [
  ['/', 'listen', 'Listen'],
  ['/globe', 'globe', 'Globe'],
  ['/playlists', 'playlists', 'Playlists'],
  ['/history', 'history', 'History'],
];
const tabOf = p =>
  p === '/' || p.startsWith('/place') || p.startsWith('/song') || p.startsWith('/artist')
    ? '/'
    : p.startsWith('/globe')
      ? '/globe'
      : /^\/(playlists|p\/|new|life|both|smart|room)/.test(p)
        ? '/playlists'
        : /^\/(history|tree|genre|people)/.test(p)
          ? '/history'
          : /^\/(search|library)/.test(p)
            ? '/search'
            : '';
/* Pages that have a line of their own in the sidebar: a playlist, the loved songs. One line is marked, not two. */
const own = p =>
  p === '/new' ||
  (p === '/smart/loved' && Object.keys(loved.value).length > 0) ||
  rooms.value
    .filter(r => r.title)
    .slice(0, 8)
    .some(r => p === '/p/' + r.id);
export const slim = signal(false);
export const Avatar = () => (
  <>
    {isOwner.value && (
      <a class="ib sm own" href={'/admin/' + get('admin', 'overview')} aria-label="Admin">
        <Icon n="chart" />
      </a>
    )}
    <a class="avatar" href="/you" aria-label={'You' + (fresh.value ? `, ${plural(fresh.value, 'new message')}` : '')}>
      {profile.value?.handle ? initials() : <Icon n="person" />}
      {fresh.value > 0 && <em class="num">{fresh.value}</em>}
    </a>
  </>
);

export function Shell({ children }) {
  const p = at.value.path,
    tab = tabOf(p),
    bare = /^\/(listen|friends|guess)\/|^\/room\/(?!new$)|^\/life\/ear|^\/both\/(.*\/)?ear$/.test(p);
  /* Scrolling down makes room: the tabs shrink to one button and the player moves in beside it. A page that is pulled past its end and
     springs back has not been scrolled up. */
  useEffect(() => {
    const at = () => Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
    let y0 = at(),
      acc = 0;
    const f = () => {
      const y = at(),
        d = y - y0;
      y0 = y;
      if (y < 40) {
        slim.value = false;
        acc = 0;
        return;
      }
      if (d * acc < 0) acc = 0;
      acc += d;
      if (acc > 46) slim.value = true;
      else if (acc < -26) slim.value = false;
    };
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, []);
  useEffect(() => {
    slim.value = false;
  }, [p]);
  /* where an assistant is let in there is one thing to decide, and nothing else to go to */
  if (p === '/authorize')
    return (
      <>
        <div class="shell alone">{children}</div>
        <ToastHost />
      </>
    );
  return (
    <>
      <nav class="side" aria-label="Main">
        <a class="brand" href="/">
          <Mark />
          World Music
          <br />
          Time Machine
        </a>
        <a class={'nav' + (p.startsWith('/search') ? ' on' : '')} href="/search">
          <Icon n="search" />
          Search
        </a>
        {TABS.map(([h, i, l]) => (
          <a key={h} class={'nav' + (tab === h && !own(p) ? ' on' : '')} href={h}>
            <Icon n={i} />
            {l}
          </a>
        ))}
        <h4>Library</h4>
        {[
          ['songs', 'note', 'Songs'],
          ['artists', 'mic', 'Artists'],
          ['genres', 'guitar', 'Genres'],
          ['places', 'pin', 'Places'],
        ].map(([k, i, l]) => (
          <a key={k} class={'nav' + (p === '/library/' + k ? ' on' : '')} href={'/library/' + k}>
            <Icon n={i} />
            {l}
          </a>
        ))}
        <h4>Playlists</h4>
        <a class={'nav' + (p === '/new' ? ' on' : '')} href="/new">
          <Icon n="plus" />
          New playlist
        </a>
        {Object.keys(loved.value).length > 0 && (
          <a class={'nav' + (p === '/smart/loved' ? ' on' : '')} href="/smart/loved">
            <Icon n="heart_fill" />
            Loved songs
          </a>
        )}
        {Object.keys(followed.value).length > 0 && (
          <a class={'nav' + (p.startsWith('/you/artists') ? ' on' : '')} href="/you/artists">
            <Icon n="mic" />
            Your artists
          </a>
        )}
        {rooms.value
          .filter(r => r.title)
          .slice(0, 8)
          .map(r => (
            <a key={r.id} class={'nav' + (p === '/p/' + r.id ? ' on' : '')} href={'/p/' + r.id}>
              <Icon n="playlists" style="color:var(--fg-3)" />
              <span class="trunc">{r.title}</span>
            </a>
          ))}
        <div class="me">
          {(friends.value.length > 0 || fresh.value > 0) && (
            <a class={'nav' + (/^\/(friends|u\/)/.test(p) ? ' on' : '')} href="/friends">
              <Icon n="people" />
              Friends
              {fresh.value > 0 && <em class="cnt num">{fresh.value}</em>}
            </a>
          )}
          {isOwner.value && (
            <a class={'nav' + (p.startsWith('/admin') ? ' on' : '')} href="/admin">
              <Icon n="chart" />
              Admin
            </a>
          )}
          <a
            class={'nav' + (/^\/(you(?!\/artists)|passport|settings|connect)/.test(p) ? ' on' : '')}
            href="/you"
            style="height:44px"
          >
            <span class="avatar" style="width:28px;height:28px;font-size:12px">
              {profile.value?.handle ? initials() : <Icon n="person" style="color:inherit;width:14px;height:14px" />}
            </span>
            {profile.value?.handle || (user.value ? 'You' : 'Your passport')}
          </a>
        </div>
      </nav>
      <div class="shell">{children}</div>
      {!bare && (
        <div class={'dock' + (slim.value ? ' slim' : '') + (p.startsWith('/globe') ? ' dark' : '')}>
          <Mini />
          <nav class="tabs glass" aria-label="Main">
            {TABS.map(([h, i, l]) => (
              <a
                key={h}
                href={h}
                class={tab === h ? 'on' : !tab && h === '/' ? 'rep' : ''}
                aria-current={tab === h ? 'page' : null}
                onClick={e => {
                  if (slim.value) {
                    e.preventDefault();
                    slim.value = false;
                  }
                }}
              >
                <Icon n={i} />
                <span>{l}</span>
              </a>
            ))}
          </nav>
          <a class={'find glass' + (tab === '/search' ? ' on' : '')} href="/search" aria-label="Search">
            <Icon n="search" />
          </a>
        </div>
      )}
      <NowPlaying />
      <Whole low={slim.value} />
      <SheetHost />
      <MenuHost />
      <ToastHost />
    </>
  );
}
