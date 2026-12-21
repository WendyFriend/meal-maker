import type {
    JournalEntry,
    JournalEntryInput,
    MealNote,
} from '../../shared/types/journal';
import type { MealIngredient } from '../../shared/types/types';
import {
    deleteJournalEntry,
    getJournalEntries,
    reorderJournalEntries,
    saveJournalEntry,
    updateJournalEntryIngredients,
    updateJournalEntryName,
    updateJournalEntryNote,
} from '../services/journalService';
import { localDateValue } from './nutrition';
import { deviceDiary, storeDeviceDiary } from '../services/deviceData';

/**
 * Where My Diary reads and writes its meals: the account's diary, or (on a
 * shared day) a copy kept on the page until the viewer saves it.
 */
export type JournalStore = {
    getEntries: (day: string) => Promise<JournalEntry[]>;
    save: (entry: JournalEntryInput, source?: symbol) => Promise<JournalEntry>;
    updateIngredients: (
        id: string,
        ingredients: MealIngredient[],
        source?: symbol,
    ) => Promise<JournalEntry>;
    updateName: (
        id: string,
        mealName: string,
        source?: symbol,
    ) => Promise<JournalEntry>;
    updateNote: (
        id: string,
        note: MealNote,
        source?: symbol,
    ) => Promise<JournalEntry>;
    remove: (id: string, source?: symbol) => Promise<void>;
    reorder: (day: string, orderedIds: string[]) => Promise<void>;
};

// Looked up when called, so a test can stand in for any of them.
export const accountJournal: JournalStore = {
    getEntries: (day) => getJournalEntries(day),
    save: (entry, source) => saveJournalEntry(entry, source),
    updateIngredients: (id, ingredients, source) =>
        updateJournalEntryIngredients(id, ingredients, source),
    updateName: (id, mealName, source) =>
        updateJournalEntryName(id, mealName, source),
    updateNote: (id, note, source) => updateJournalEntryNote(id, note, source),
    remove: (id, source) => deleteJournalEntry(id, source),
    reorder: (day, orderedIds) => reorderJournalEntries(day, orderedIds),
};

/** `entry` with a note change applied as it is saved: emptied ones go. */
export function withNote(
    entry: JournalEntry,
    { note, photoUrls }: MealNote,
): JournalEntry {
    const next = { ...entry };
    if (note !== undefined) next.note = note.trim() || undefined;
    if (photoUrls !== undefined)
        next.photoUrls = photoUrls.length ? photoUrls : undefined;
    return next;
}

/** A diary kept in memory, starting from `entries` (a shared day). */
export function pageJournal(entries: JournalEntry[]) {
    let all = entries.map((entry) => ({ ...entry }));
    const dayOf = (entry: JournalEntry) =>
        localDateValue(new Date(entry.eatenAt));
    function find(id: string) {
        const entry = all.find((candidate) => candidate.id === id);
        if (!entry) throw new Error('That meal is no longer here.');
        return entry;
    }
    function replace(next: JournalEntry) {
        all = all.map((entry) => (entry.id === next.id ? next : entry));
        return next;
    }
    const store: JournalStore & { entries: () => JournalEntry[] } = {
        /** Every meal, in each day's order (to save them all). */
        entries: () => all,
        getEntries: async (day) =>
            all.filter((entry) => dayOf(entry) === day).map((e) => ({ ...e })),
        save: async (input) => {
            const entry = { ...input, id: crypto.randomUUID() };
            all = [...all, entry];
            return entry;
        },
        updateIngredients: async (id, ingredients) =>
            replace({ ...find(id), ingredients }),
        updateName: async (id, mealName) =>
            replace({ ...find(id), mealName: mealName.trim() }),
        updateNote: async (id, note) => replace(withNote(find(id), note)),
        remove: async (id) => {
            all = all.filter((entry) => entry.id !== id);
        },
        reorder: async (day, orderedIds) => {
            const order = new Map(orderedIds.map((id, index) => [id, index]));
            const ofDay = all
                .filter((entry) => dayOf(entry) === day)
                .sort(
                    (a, b) =>
                        (order.get(a.id) ?? Infinity) -
                        (order.get(b.id) ?? Infinity),
                );
            all = [...all.filter((entry) => dayOf(entry) !== day), ...ofDay];
        },
    };
    return store;
}

/**
 * A guest's diary, kept on this device (survives a reload) until they sign
 * up, when it moves to the account (`moveDeviceData`).
 */
export function deviceJournal(): JournalStore {
    const page = pageJournal(deviceDiary());
    const kept = <T>(change: Promise<T>) =>
        change.then((result) => {
            storeDeviceDiary(page.entries());
            return result;
        });
    return {
        getEntries: (day) => page.getEntries(day),
        save: (entry) => kept(page.save(entry)),
        updateIngredients: (id, ingredients) =>
            kept(page.updateIngredients(id, ingredients)),
        updateName: (id, mealName) => kept(page.updateName(id, mealName)),
        updateNote: (id, note) => kept(page.updateNote(id, note)),
        remove: (id) => kept(page.remove(id)),
        reorder: (day, orderedIds) => kept(page.reorder(day, orderedIds)),
    };
}
