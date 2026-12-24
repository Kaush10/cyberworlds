import { parseSave, type SaveFile, type WorldSave } from '../sim/world/save';
import type { Standing } from './atlas';
import type { WorldOf } from './worlds';

const KEY = 'cyberworlds.journey';

/** What is kept of the journey between visits, and what can be told from it. */
export class JourneyFile {
  private readonly file: SaveFile;

  constructor(private readonly worlds: readonly WorldOf[], text: string | null = localStorage.getItem(KEY)) {
    this.file = parseSave(text);
  }

  of(world: number): WorldSave | undefined {
    return this.file[this.worlds[world]!.id];
  }

  keep(world: number, save: WorldSave): void {
    this.file[this.worlds[world]!.id] = save;
    localStorage.setItem(KEY, JSON.stringify(this.file));
  }

  /** Seconds of journey so far. */
  get seconds(): number {
    return Math.max(0, ...Object.values(this.file).map((s) => s.journey));
  }

  /** Whether a world's great effect has happened, so that the next one is open. */
  private told(world: number): boolean {
    return ['after', 'departed'].includes(this.of(world)?.act ?? '');
  }

  standing(world: number): Standing {
    if (this.told(world)) return 'told';
    if (this.of(world)) return 'begun';
    return this.worlds[world]!.fetch && (world === 0 || this.told(world - 1)) ? 'open' : 'sealed';
  }

  /** Where the journey goes on: the world played last, or the one after it when it had let the Voyager go. */
  get next(): number {
    const { worlds } = this;
    const last = worlds.reduce((best, _, i) => ((this.of(i)?.journey ?? -1) > (this.of(best)?.journey ?? -1) ? i : best), 0);
    return this.of(last)?.act === 'departed' && worlds[last + 1]?.fetch ? last + 1 : last;
  }
}
