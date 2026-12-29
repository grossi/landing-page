/** A critically damped spring. It can be aimed elsewhere at any moment and keeps its speed. */
export class Spring {
  value: number;
  target: number;
  velocity = 0;
  /** True while a finger holds the value. */
  held = false;

  constructor(
    value: number,
    private stiffness: number
  ) {
    this.value = this.target = value;
  }

  get resting() {
    return !this.held && this.value === this.target && !this.velocity;
  }

  /** Jump there without moving. */
  set(value: number) {
    this.value = this.target = value;
    this.velocity = 0;
  }

  step(seconds: number) {
    if (this.held || this.resting) return;
    const w = this.stiffness;
    const offset = this.value - this.target;
    const push = this.velocity + w * offset;
    const decay = Math.exp(-w * seconds);
    this.value = this.target + (offset + push * seconds) * decay;
    this.velocity = (this.velocity - w * push * seconds) * decay;
    if (
      Math.abs(this.value - this.target) < 0.0004 &&
      Math.abs(this.velocity) < 0.004
    )
      this.set(this.target);
  }
}
