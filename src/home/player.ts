// What the deck shows and when it goes on, without a page: a scenario of the deck, and a beat of the scenario.
export class Player {
  at: number;
  beat: number;
  moving: boolean;
  flipping: boolean; // from scenario to scenario. Ends for good with the first touch, focus or pointer
  held = false; // while somebody hovers or focuses
  readonly beats: number;
  readonly rests: number[];

  constructor(rests: number[], beats: number, still: boolean) {
    this.rests = rests;
    this.beats = beats;
    this.at = 0;
    this.beat = still ? rests[0] : 0;
    this.moving = this.flipping = !still;
  }

  get runs() {
    return this.moving && !this.held;
  }

  next() {
    if (this.beat < this.beats - 1) this.beat += 1;
    else if (this.flipping) this.show(this.at + 1);
    else this.beat = 0;
  }

  show(at: number) {
    this.at = (at + this.rests.length) % this.rests.length;
    this.beat = this.moving ? 0 : this.rests[this.at];
  }

  pick(beat: number) {
    this.flipping = this.moving = false;
    this.beat = beat;
  }

  touch() {
    this.flipping = false;
  }

  hold(on: boolean) {
    if (on) this.touch();
    this.held = on;
  }

  // Play goes on under the pointer that pressed it.
  toggle() {
    this.touch();
    this.held = false;
    this.moving = !this.moving;
  }

  key(key: string): boolean {
    const last = this.rests.length - 1;
    const to = { ArrowRight: this.at + 1, ArrowDown: this.at + 1, ArrowLeft: this.at - 1, ArrowUp: this.at - 1, Home: 0, End: last }[key];
    if (to === undefined) return false;
    this.show(to);
    return true;
  }

  // A swipe to the left brings the next one. One that is short, or more down than across, is not a swipe.
  swipe(dx: number, dy: number) {
    if (Math.abs(dx) >= 45 && Math.abs(dx) >= 1.5 * Math.abs(dy)) this.show(this.at + (dx < 0 ? 1 : -1));
  }
}
