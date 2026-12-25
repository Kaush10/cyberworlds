import { Crossing } from '../../src/journey/crossing';
import { PlayerHands } from '../../src/journey/hands';
import { parseSettings } from '../../src/journey/settings';
import { WORLDS } from '../../src/journey/worlds';

/** The cloud between the worlds, by itself: ?world=<1 to 7> for whose light it stands in. `crossing` on window says over, thicken, part. */
const light = WORLDS[Number(new URLSearchParams(location.search).get('world') ?? 1) - 1]!.light;
const crossing = new Crossing(light);
document.body.append(crossing.canvas);
const hands = new PlayerHands(crossing.canvas, parseSettings(null), () => {}, () => {});
function loop() {
  hands.poll({ yaw: 0, pitch: 0 }, 1 / 60);
  crossing.hands(hands.read());
  requestAnimationFrame(loop);
}
loop();
Object.assign(window, { crossing, light, WORLDS });
