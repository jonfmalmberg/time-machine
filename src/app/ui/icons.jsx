/* Icons: Framework7 Icons (MIT), drawn in the manner of Apple's symbols. Only the ones named here are shipped. */
import { useId } from 'preact/hooks';
import { drawn } from '../../shared/drawn.jsx';
import music_house_fill from 'framework7-icons/svg/headphones.svg';
import globe from 'framework7-icons/svg/globe.svg';
import playlists from 'framework7-icons/svg/music_note_list.svg';
import book from 'framework7-icons/svg/book_fill.svg';
import search from 'framework7-icons/svg/search.svg';
import play from 'framework7-icons/svg/play_fill.svg';
import pause from 'framework7-icons/svg/pause_fill.svg';
import next from 'framework7-icons/svg/forward_fill.svg';
import prev from 'framework7-icons/svg/backward_fill.svg';
import shuffle from 'framework7-icons/svg/shuffle.svg';
import dice from 'framework7-icons/svg/wand_stars.svg';
import more from 'framework7-icons/svg/ellipsis.svg';
import chev from 'framework7-icons/svg/chevron_right.svg';
import back from 'framework7-icons/svg/chevron_left.svg';
import down from 'framework7-icons/svg/chevron_down.svg';
import updown from 'framework7-icons/svg/chevron_up_chevron_down.svg';
import x from 'framework7-icons/svg/xmark.svg';
import check from 'framework7-icons/svg/checkmark_alt.svg';
import comment from 'framework7-icons/svg/bubble_left_fill.svg';
import send from 'framework7-icons/svg/arrow_up.svg';
import share from 'framework7-icons/svg/square_arrow_up.svg';
import link from 'framework7-icons/svg/link.svg';
import lock from 'framework7-icons/svg/lock_fill.svg';
import plus from 'framework7-icons/svg/plus.svg';
import minus from 'framework7-icons/svg/minus.svg';
import heart from 'framework7-icons/svg/heart.svg';
import heart_fill from 'framework7-icons/svg/heart_fill.svg';
import person from 'framework7-icons/svg/person_fill.svg';
import people from 'framework7-icons/svg/person_2_fill.svg';
import gear from 'framework7-icons/svg/gear_alt_fill.svg';
import sparkles from 'framework7-icons/svg/sparkles.svg';
import ticket from 'framework7-icons/svg/tickets_fill.svg';
import tree from 'framework7-icons/svg/arrow_branch.svg';
import clock from 'framework7-icons/svg/clock_fill.svg';
import pin from 'framework7-icons/svg/map_pin_ellipse.svg';
import layers from 'framework7-icons/svg/layers_alt_fill.svg';
import locate from 'framework7-icons/svg/location_fill.svg';
import note from 'framework7-icons/svg/music_note.svg';
import notes from 'framework7-icons/svg/music_note_2.svg';
import mic from 'framework7-icons/svg/music_mic.svg';
import host from 'framework7-icons/svg/mic_fill.svg';
import phone from 'framework7-icons/svg/device_phone_portrait.svg';
import stop from 'framework7-icons/svg/stop_fill.svg';
import guitar from 'framework7-icons/svg/guitars.svg';
import album from 'framework7-icons/svg/music_albums_fill.svg';
import list from 'framework7-icons/svg/list_bullet.svg';
import chart from 'framework7-icons/svg/chart_bar_fill.svg';
import tray from 'framework7-icons/svg/tray_fill.svg';
import map from 'framework7-icons/svg/map_fill.svg';
import trash from 'framework7-icons/svg/trash.svg';
import pencil from 'framework7-icons/svg/pencil.svg';
import copy from 'framework7-icons/svg/square_on_square.svg';
import ext from 'framework7-icons/svg/arrow_up_right.svg';
import sun from 'framework7-icons/svg/sun_max_fill.svg';
import moon from 'framework7-icons/svg/moon_fill.svg';
import info from 'framework7-icons/svg/info_circle.svg';
import flag from 'framework7-icons/svg/flag_fill.svg';
import filter from 'framework7-icons/svg/line_horizontal_3_decrease.svg';
import sort from 'framework7-icons/svg/arrow_up_arrow_down.svg';
import refresh from 'framework7-icons/svg/arrow_clockwise.svg';
import undo from 'framework7-icons/svg/arrow_uturn_left.svg';
import film from 'framework7-icons/svg/tv_fill.svg';
import logo_google from 'framework7-icons/svg/logo_google.svg';
import logo_apple from 'framework7-icons/svg/logo_apple.svg';
import gift from 'framework7-icons/svg/gift_fill.svg';
import journey from 'framework7-icons/svg/compass_fill.svg';
import out from 'framework7-icons/svg/square_arrow_right.svg';
import bolt from 'framework7-icons/svg/bolt_fill.svg';
import eye from 'framework7-icons/svg/eye_fill.svg';
import doc from 'framework7-icons/svg/doc_text_fill.svg';
import calendar from 'framework7-icons/svg/calendar.svg';
import grid from 'framework7-icons/svg/square_grid_2x2_fill.svg';
import bulb from 'framework7-icons/svg/lightbulb_fill.svg';
import radio from 'framework7-icons/svg/antenna_radiowaves_left_right.svg';
import expand from 'framework7-icons/svg/arrow_up_left_arrow_down_right.svg';
import grip from 'framework7-icons/svg/line_horizontal_3.svg';
import downward from 'framework7-icons/svg/arrow_down.svg';
import thumb from 'framework7-icons/svg/hand_thumbsup.svg';
import thumb_fill from 'framework7-icons/svg/hand_thumbsup_fill.svg';
import nope from 'framework7-icons/svg/hand_thumbsdown.svg';
import nope_fill from 'framework7-icons/svg/hand_thumbsdown_fill.svg';
import ban from 'framework7-icons/svg/xmark_circle_fill.svg';
import sound from 'framework7-icons/svg/speaker_2_fill.svg';
import mute from 'framework7-icons/svg/speaker_slash_fill.svg';
import qr from 'framework7-icons/svg/qrcode.svg';
import invite from 'framework7-icons/svg/person_badge_plus_fill.svg';
import both from 'framework7-icons/svg/person_2_square_stack_fill.svg';
import bell from 'framework7-icons/svg/bell_fill.svg';
import rise from 'framework7-icons/svg/arrowtriangle_up_fill.svg';
import fall from 'framework7-icons/svg/arrowtriangle_down_fill.svg';

const RAW = {
  listen: music_house_fill,
  globe,
  playlists,
  history: book,
  expand,
  grip,
  downward,
  thumb,
  thumb_fill,
  nope,
  nope_fill,
  ban,
  sound,
  mute,
  qr,
  invite,
  both,
  bell,
  rise,
  fall,
  search,
  play,
  pause,
  next,
  prev,
  shuffle,
  dice,
  more,
  chev,
  back,
  down,
  updown,
  x,
  check,
  comment,
  send,
  share,
  link,
  lock,
  plus,
  minus,
  heart,
  heart_fill,
  person,
  people,
  gear,
  sparkles,
  ticket,
  tree,
  clock,
  pin,
  layers,
  locate,
  note,
  notes,
  mic,
  host,
  phone,
  stop,
  guitar,
  album,
  list,
  chart,
  tray,
  map,
  trash,
  pencil,
  copy,
  ext,
  sun,
  moon,
  info,
  flag,
  filter,
  sort,
  refresh,
  undo,
  film,
  logo_google,
  logo_apple,
  gift,
  journey,
  out,
  bolt,
  eye,
  doc,
  calendar,
  grid,
  bulb,
  radio,
};
export const Icon = drawn(RAW);
/* The mark: sound bars in the shape of a globe, with the year's needle for an axis. Each copy has a gradient of its own: one that is
   borrowed from a hidden copy, such as the bar's on a phone, is not drawn. */
export const Mark = p => {
  const id = useId();
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" {...p}>
      <defs>
        <linearGradient id={id} x1="0" y1="8" x2="0" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#ffc661" />
          <stop offset="1" stop-color="#ee7a12" />
        </linearGradient>
      </defs>
      {[-3, -2, -1, 1, 2, 3].map(k => {
        const h = Math.sqrt(21.5 ** 2 - (k * 6.35) ** 2);
        return <rect key={k} x={29.7 + k * 6.35} y={32 - h} width="4.6" height={2 * h} rx="2.3" fill={`url(#${id})`} />;
      })}
      <rect x="29.7" y="4.3" width="4.6" height="55.4" rx="2.3" fill="currentColor" />
    </svg>
  );
};
