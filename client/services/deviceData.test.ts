import { beforeEach, expect, it, vi } from 'vitest';
import { deviceJournal } from '../journal/journalStore';
import { localDateValue } from '../journal/nutrition';
import { deviceDiary, moveDeviceData, saveDeviceFood } from './deviceData';
import { savePending } from './pendingSave';

vi.mock('./pendingSave', () => ({
    savePending: vi.fn(async () => undefined),
}));

beforeEach(() => {
    localStorage.clear();
    vi.mocked(savePending).mockClear();
});

const today = localDateValue();
const meal = (mealName: string) => ({
    mealName,
    eatenAt: new Date().toISOString(),
    ingredients: [],
});

it('keeps a guest’s diary on the device, across a reload', async () => {
    const journal = deviceJournal();
    const breakfast = await journal.save(meal('Breakfast'));
    await journal.save(meal('Lunch'));
    await journal.updateName(breakfast.id, 'Oats');

    // A new visit reads the same diary.
    const again = deviceJournal();
    expect((await again.getEntries(today)).map((e) => e.mealName)).toEqual([
        'Oats',
        'Lunch',
    ]);
    await again.remove(breakfast.id);
    expect(deviceDiary().map((e) => e.mealName)).toEqual(['Lunch']);
});

it('moves the diary and starred foods into the account once, then clears them', async () => {
    await deviceJournal().save(meal('Dinner'));
    await saveDeviceFood({
        name: 'Pumpkin',
        caloriesPer100g: 26,
        proteinPer100g: 1,
        carbohydratePer100g: 6.5,
        fatPer100g: 0.1,
    });

    const [first, second] = await Promise.all([
        moveDeviceData(),
        moveDeviceData(),
    ]);
    expect(first).toBe('Your diary and foods are saved to your account.');
    expect(second).toBe(first);
    expect(savePending).toHaveBeenCalledTimes(2);
    expect(savePending).toHaveBeenCalledWith({
        kind: 'meals',
        meals: [expect.not.objectContaining({ id: expect.anything() })],
    });
    expect(savePending).toHaveBeenCalledWith({
        kind: 'ingredient',
        ingredient: expect.not.objectContaining({
            ingredientId: expect.anything(),
        }),
    });
    expect(deviceDiary()).toEqual([]);
    expect(localStorage.getItem('meal-maker-device-foods')).toBeNull();
    await expect(moveDeviceData()).resolves.toBeUndefined();
});

it('keeps them on the device when saving fails', async () => {
    await deviceJournal().save(meal('Dinner'));
    vi.mocked(savePending).mockRejectedValueOnce(new Error('offline'));
    await expect(moveDeviceData()).rejects.toThrow('offline');
    expect(deviceDiary()).toHaveLength(1);
});
