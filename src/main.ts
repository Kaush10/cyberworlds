import { guard } from './gate/gate';

/** The game is a bundle of its own, so a locked page never fetches it. */
const enter = () => import('./boot');
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
// A local server plays straight away. `?gate=1` puts the gate there too, for its tests.
void (local && new URLSearchParams(location.search).get('gate') !== '1' ? enter() : guard(enter));
