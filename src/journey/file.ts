import { parseSave, type SaveFile, type WorldSave } from '../sim/world/save';
import type { Standing } from './atlas';
import type { WorldOf } from './worlds';

const KEY = 'cyberworlds.journey';

export function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function write(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* The in-memory journey still works in private browsing. */ }
}

/** What is kept of the journey between visits, and what can be told from it. */
export class JourneyFile {
  private readonly file: SaveFile;

  constructor(private readonly worlds: readonly WorldOf[], text: string | null = read(KEY)) {
    this.file = parseSave(text);
  }

  of(world: number): WorldSave | undefined {
    return this.file[this.worlds[world]!.id];
  }

  keep(world: number, save: WorldSave): void {
    const kept = this.of(world);
    if (kept?.inscription) save.inscription = true;
    if (kept?.ringRun) save.ringRun = true;
    if (this.told(world) && save.act !== 'after' && save.act !== 'departed') save.awakened = true;
    this.file[this.worlds[world]!.id] = save;
    write(KEY, JSON.stringify(this.file));
  }

  /** Seconds of journey so far. */
  get seconds(): number {
    return Math.max(0, ...Object.values(this.file).map((s) => s.journey));
  }

  /** Whether a world's great effect has happened, so that the next one is open. */
  private told(world: number): boolean {
    return !!this.of(world)?.awakened || ['after', 'departed'].includes(this.of(world)?.act ?? '');
  }

  standing(world: number): Standing {
    if (this.told(world)) return 'told';
    if (this.of(world)) return 'begun';
    return world === 0 || this.told(world - 1) ? 'open' : 'sealed';
  }

  /** Where the journey goes on: the world played last, or the one after it when it had let the Voyager go. */
  get next(): number {
    const { worlds } = this;
    const last = worlds.reduce((best, _, i) => ((this.of(i)?.journey ?? -1) > (this.of(best)?.journey ?? -1) ? i : best), 0);
    return this.of(last)?.act === 'departed' && worlds[last + 1] ? last + 1 : last;
  }
}
