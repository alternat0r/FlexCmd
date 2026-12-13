// Switching tabs by the clock, for showing on a screen or projector. No DOM code,
// so it can be tested alone.

export const MIN_SECONDS = 3; // as the settings file is checked
export const MAX_SECONDS = 3600;
export const choices = [5, 10, 15, 30, 60, 300];

export const duration = (seconds: number) =>
    (seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`);

// seconds reads a time typed by the user; undefined if it cannot be used.
export function seconds(typed: string): number | undefined {
    const value = Number(typed.trim());
    return Number.isInteger(value) && value >= MIN_SECONDS && value <= MAX_SECONDS ? value : undefined;
}

export class Slideshow {
    private timer?: ReturnType<typeof setInterval>;
    private every = 0;
    private readonly advance: () => void;

    constructor(advance: () => void) {
        this.advance = advance;
    }

    get running() {
        return this.timer !== undefined;
    }

    start(every: number) {
        this.stop();
        this.every = every;
        this.timer = setInterval(this.advance, every * 1000);
    }

    // restart gives the tab now showing its full time.
    restart() {
        if (this.running) this.start(this.every);
    }

    stop() {
        clearInterval(this.timer);
        this.timer = undefined;
    }
}
