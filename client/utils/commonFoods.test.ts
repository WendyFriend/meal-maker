import { expect, it } from 'vitest';
import { commonFoodId, POPULAR_FOODS } from './commonFoods';

it('finds everyday foods by whole words, not products made from them', () => {
    expect(commonFoodId('Eggs')).toBe(171287);
    expect(commonFoodId('Grilled chicken breast')).toBe(171077);
    expect(commonFoodId('Sweet potato')).toBe(168482);
    expect(commonFoodId('Potatoes, boiled')).toBe(170026);
    expect(commonFoodId('Eggplant')).toBeUndefined();
    expect(commonFoodId('Garlic powder')).toBeUndefined();
    expect(commonFoodId('Oat milk')).toBeUndefined();
    expect(commonFoodId('Black pepper')).toBeUndefined();
});

it('has a picture for every popular food', () => {
    for (const name of POPULAR_FOODS)
        expect(commonFoodId(name), name).toBeDefined();
});
