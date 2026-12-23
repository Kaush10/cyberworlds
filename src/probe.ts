import type { App } from './app';
import type { View } from './sim/camera';
import type { Craft } from './sim/craft';
import { controlsAtRest } from './sim/game';
import type { Panel } from './ui/contract';

/**
 * `?probe` exposes the running game to the headless playthrough and to framing work.
 * Reading is always safe. `place`, `wake`, `aim` and `run` stage a moment to look at.
 */
export function installProbe(app: App): void {
  const probe = {
    app,
    get ready() {
      return app.stats !== null;
    },
    read() {
      const { craft, world, phase, time } = app.game;
      return {
        phase,
        time,
        panel: app.panel,
        craft: { ...craft },
        speed: Math.hypot(craft.vx, craft.vz),
        relays: world.relays.map((r) => ({ phase: r.phase, conduits: [...r.conduits] })),
        gate: world.gate,
        awaken: world.awaken,
        view: app.game.sample().view,
        stats: app.stats,
      };
    },
    place(at: Partial<Craft>) {
      app.game.phase = 'playing';
      Object.assign(app.game.craft, at);
      app.game.recentre();
    },
    /** Marks relays awake and jumps the realm to its settled state. */
    wake(awake: boolean[]) {
      awake.forEach((on, i) => {
        const relay = app.game.world.relays[i]!;
        relay.phase = on ? 'awake' : 'dormant';
        relay.bloom = on ? 1 : 0;
        relay.conduits.fill(on);
      });
      app.game.world.awaken = awake.filter(Boolean).length / awake.length;
      if (awake.every(Boolean)) {
        app.game.world.gate = 'open';
        app.game.world.gateBloom = 1;
      }
    },
    /** Pins the camera, or releases it with null. */
    aim(view: View | null) {
      app.game.pinned = view;
    },
    /** Runs the simulation ahead without rendering. */
    run(seconds: number, controls: Partial<ReturnType<typeof controlsAtRest>> = {}) {
      for (let t = 0; t < seconds; t += 0.05) app.game.advance(0.05, { ...controlsAtRest(), ...controls });
    },
    open: (panel: Panel) => (app.panel = panel),
  };
  Object.assign(window, { __cyberworlds: probe });
}

