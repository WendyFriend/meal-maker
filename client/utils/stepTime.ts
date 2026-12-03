const TIME =
    /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i;

/**
 * How long a step takes, as its text says ("simmer for 25-30 minutes" →
 * "25–30 min"), for a small time pill; the first time named, if any.
 */
export function stepTime(text: string): string | undefined {
    const match = TIME.exec(text);
    if (!match) return undefined;
    const [, from, to, unit] = match;
    const kind = unit.toLowerCase();
    const short = kind.startsWith('s')
        ? 'sec'
        : kind.startsWith('m')
          ? 'min'
          : Number(to ?? from) === 1
            ? 'hr'
            : 'hrs';
    return `${to ? `${from}–${to}` : from} ${short}`;
}
