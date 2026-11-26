import { expect, it } from 'vitest';
import { EVERYDAY_FOODS } from './everydayFoods';
import {
    findFoods,
    foodKey,
    matchesSearch,
    rankByCloseness,
    searchCloseness,
} from './foodSearch';

const find = (query: string, names: readonly string[] = EVERYDAY_FOODS) =>
    findFoods([...names], query, (name) => name, 8);

it('puts the food itself before foods that only start with its name', () => {
    const names = [
        'Pumpkin seeds',
        'Pumpkin, raw',
        'Pie, pumpkin',
        'Seeds, pumpkin and squash seed kernels, dried',
    ];
    expect(rankByCloseness(names, 'Pumpkin', (name) => name)).toEqual([
        'Pumpkin, raw',
        'Pumpkin seeds',
        'Pie, pumpkin',
        'Seeds, pumpkin and squash seed kernels, dried',
    ]);
});

it('treats an exact name and simple plurals as closest', () => {
    expect(searchCloseness('Pumpkin', 'pumpkin')).toBe(0);
    expect(searchCloseness('Pumpkins, raw', 'pumpkin')).toBe(1);
    expect(searchCloseness('Pumpkin, raw', 'pumpkins')).toBe(1);
    // Equally close results keep the order they came in.
    expect(
        rankByCloseness(['Tofu, firm', 'Tofu, silken'], 'tofu', (n) => n),
    ).toEqual(['Tofu, firm', 'Tofu, silken']);
});

it('matches every typed word in any order, each starting a word', () => {
    expect(matchesSearch('Lentils veggies cake', 'lentils cake')).toBe(true);
    expect(matchesSearch('Lentils veggies cake', 'cake lent')).toBe(true);
    expect(matchesSearch('Lentils veggies cake', 'ntil')).toBe(true);
    expect(matchesSearch('Lentils veggies cake', 'lentil cakes')).toBe(true);
    expect(matchesSearch('Lentils veggies cake', 'lentil soup')).toBe(false);
    expect(matchesSearch('Lentils veggies cake', '')).toBe(false);
    // Whole-phrase matches still rank first.
    expect(
        rankByCloseness(
            ['Lentils veggies cake', 'Lentil cake'],
            'lentils cake',
            (name) => name,
        ),
    ).toEqual(['Lentil cake', 'Lentils veggies cake']);
});

it('forgives slips and spacing, finished or not', () => {
    for (const typed of ['symilk', 'symil', 'soy milk', 'soymlik', 'Soymilk'])
        expect(find(typed)[0]).toBe('Soymilk');
    expect(find('brocoli')[0]).toBe('Broccoli');
    expect(find('yoghurt')).toContain('Greek yogurt');
    expect(find('sweet potatos')[0]).toBe('Sweet potato');
    // Spacing either way.
    expect(find('soymilk', ['Soy milk'])).toEqual(['Soy milk']);
    expect(find('soy milk', ['Vanilla soymilk'])).toEqual(['Vanilla soymilk']);
    expect(foodKey('Soy milk')).toBe(foodKey('Soymilk'));
});

it('allows slips only when nothing matches as typed', () => {
    expect(find('beef')).toContain('Ground beef');
    expect(find('beef')).not.toContain('Beetroot');
    // Too short or too different to be a slip.
    expect(matchesSearch('Rice', 'ice')).toBe(true);
    expect(matchesSearch('Cod', 'cad')).toBe(false);
    expect(matchesSearch('Soymilk', 'salami')).toBe(false);
    // The first letter is rarely mistyped.
    expect(matchesSearch('Rice', 'mice')).toBe(false);
});

it('puts foods beginning with an unfinished word before those containing it', () => {
    const rank = (query: string, database: string[]) =>
        rankByCloseness(
            [...find(query), ...database],
            query,
            (name) => name,
            (name) => !database.includes(name),
        );
    expect(rank('roll', ['Hard rolls', 'French rolls'])[0]).toBe('Rolled oats');
    // Everyday foods before equally close ones from the database.
    expect(rank('rolled', ['Rolled sugar ice cream cones'])[0]).toBe(
        'Rolled oats',
    );
    expect(rank('soy', ['Soy flour, low fat'])[0]).toBe('Soymilk');
    expect(rank('swee', ['Cheese sweet rolls'])[0]).toBe('Sweet potato');
    // A finished food comes first, then foods with it, then longer words.
    const eggs = rank('egg', ['Whole egg, raw']);
    expect(eggs[0]).toBe('Eggs');
    expect(eggs.indexOf('Whole egg, raw')).toBeLessThan(
        eggs.indexOf('Eggplant'),
    );
});
