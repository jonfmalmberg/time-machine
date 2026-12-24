/* The editor of a playlist (shared/editor.jsx) with the app's own signs, menus and player. */
import { Icon } from '../ui/icons.jsx';
import { Art, openMenu } from '../ui/kit.jsx';
import * as P from '../core/player.js';
import { songsOf } from '../core/rooms.js';
import { toast } from '../core/store.js';
import { Editor } from '../../shared/editor.jsx';

/* `add(section)` opens the sheet that finds a song, `flow()` asks for the order that flows best. */
export const EditRoom = ({ d, L, done, add, flow }) => (
  <Editor
    d={d}
    songs={songsOf(d)}
    edit={e => L.edit(e)}
    done={done}
    add={add}
    flow={flow}
    K={{
      Icon,
      Art,
      menu: openMenu,
      toast,
      now: P.now.value?.id,
      playing: P.playing.value,
      play: (s, S) =>
        P.now.value?.id === s.id
          ? P.toggle()
          : P.play(S, S.indexOf(s), { kind: 'room', room: d.id, title: d.title, href: '/p/' + d.id }),
    }}
  />
);
