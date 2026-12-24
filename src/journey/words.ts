/** Seconds a line takes to come and to go. */
const FADES = 0.7;

/** One line on screen that comes and goes by the world's clock, so a film shows it as a player sees it. */
export class Words {
  private shown = 0;

  constructor(private readonly at: HTMLElement) {}

  /** `line` as it should be read now, or nothing; one gives way to the next only once it has gone. */
  step(line: string | undefined, dt: number): void {
    const { at } = this;
    if (line && line !== at.textContent && this.shown < 0.02) at.textContent = line;
    const on = !!line && line === at.textContent;
    this.shown = Math.min(1, Math.max(0, this.shown + (on ? dt : -dt) / FADES));
    at.style.opacity = this.shown.toFixed(2);
  }
}
