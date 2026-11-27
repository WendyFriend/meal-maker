import { expect, it } from 'vitest';
import {
    savedSeasonings,
    seasoningKind,
    seasoningsOf,
    withSeasonings,
} from './seasonings';

it('adds typed names capitalised, split at commas, without repeats', () => {
    expect(
        withSeasonings([{ name: 'Salt' }], ' black  pepper, salt,, cumin '),
    ).toEqual([{ name: 'Salt' }, { name: 'Black pepper' }, { name: 'Cumin' }]);
});

it('saves tidy names, drops emptied rows and keeps stored amounts', () => {
    expect(
        savedSeasonings([
            { name: '  smoked   paprika ' },
            { name: '  ' },
            { name: 'Salt', amount: ' a pinch ' },
        ]),
    ).toEqual([
        { name: 'Smoked paprika' },
        { name: 'Salt', amount: 'a pinch' },
    ]);
});

it('reads name-only rows from the first version and ignores junk', () => {
    expect(
        seasoningsOf(['Salt', ' ', { name: 'Thyme', amount: '1 tsp' }, 3]),
    ).toEqual([{ name: 'Salt' }, { name: 'Thyme', amount: '1 tsp' }]);
    expect(seasoningsOf(null)).toEqual([]);
});

it('pictures salt and pepper as a shaker, herbs as a leaf, others as a jar', () => {
    expect(seasoningKind('Sea salt')).toBe('shaker');
    expect(seasoningKind('Black pepper')).toBe('shaker');
    expect(seasoningKind('Dried thyme')).toBe('herb');
    expect(seasoningKind('Bay leaf')).toBe('herb');
    expect(seasoningKind('Red pepper flakes')).toBe('spice');
    expect(seasoningKind('Cayenne pepper')).toBe('spice');
    expect(seasoningKind('Turmeric')).toBe('spice');
});
