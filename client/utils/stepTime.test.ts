import { expect, it } from 'vitest';
import { stepTime } from './stepTime';

it('reads the first time a step names', () => {
    expect(stepTime('Simmer until soft for 25-30 minutes; drain.')).toBe(
        '25–30 min',
    );
    expect(stepTime('Blanch for 2 minutes, then 1 minute more.')).toBe('2 min');
    expect(stepTime('Roast 1 to 1.5 hours.')).toBe('1–1.5 hrs');
    expect(stepTime('Rest 1 hour.')).toBe('1 hr');
    expect(stepTime('Microwave 30 secs')).toBe('30 sec');
    expect(stepTime('Heat to 71 °C / 160 °F.')).toBeUndefined();
    expect(stepTime('Season to taste.')).toBeUndefined();
});
