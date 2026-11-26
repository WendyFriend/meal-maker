/**
 * Finding foods as they are typed: which names match, and which come first.
 * Nutrition Lab matches its own database; this is for the foods held here
 * (My Foods, recipes, everyday foods) and for ordering everything together.
 */

/** Lowercase words, roughly singular, so "Pumpkins" reads as "pumpkin". */
function searchWords(text: string): string[] {
    return text
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map((word) =>
            word.length > 3 && word.endsWith('s') && !word.endsWith('ss')
                ? word.slice(0, -1)
                : word,
        );
}

/** Spacing and plurals ignored, so "soy milk" and "Soymilk" are one food. */
export function foodKey(name: string): string {
    return searchWords(name).join('');
}

/** How many slips a typed word may have: none in a short one. */
function allowedTypos(word: string) {
    return word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0;
}

/**
 * Slips (a letter missing, extra, wrong or swapped) between a typed word and
 * the closest beginning of another, so an unfinished word counts too.
 */
function typosToStart(typed: string, word: string): number {
    let before: number[] = [];
    let previous = Array.from({ length: word.length + 1 }, (_, i) => i);
    for (let i = 1; i <= typed.length; i += 1) {
        const row = [i];
        for (let j = 1; j <= word.length; j += 1) {
            row[j] = Math.min(
                previous[j] + 1,
                row[j - 1] + 1,
                previous[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1),
            );
            if (
                i > 1 &&
                j > 1 &&
                typed[i - 1] === word[j - 2] &&
                typed[i - 2] === word[j - 1]
            )
                row[j] = Math.min(row[j], before[j - 2] + 1);
        }
        before = previous;
        previous = row;
    }
    return Math.min(...previous);
}

/** Each slip outweighs any difference in how the name matches. */
const TYPO = 10;
const NO_MATCH = 100;

/** The kinds of match, closest first. */
const MATCH = {
    /** The name itself. */
    exact: 0,
    /** The food with qualifiers ("Pumpkin, raw"). */
    qualified: 1,
    /** Starting with it ("Pumpkin seeds"). */
    starts: 2,
    /** Its first word begun ("Rolled oats" for "roll"). */
    begun: 3,
    /** Containing it as a word ("Hard rolls"). */
    contains: 4,
    /** `begun`, when what was typed is a food by itself ("Eggplant"). */
    begunOther: 4.5,
    /** Every typed word starting one of its words, in any order. */
    words: 5,
    /** Somewhere inside ("ntil" in "Lentils"). */
    inside: 6,
} as const;

/** How closely a food's name matches what was typed (lower is closer). */
export function searchCloseness(name: string, query: string): number {
    const typedWords = searchWords(query);
    if (!typedWords.length) return NO_MATCH;
    const words = searchWords(name);
    const typed = typedWords.join(' ');
    const text = words.join(' ');
    const typedKey = typedWords.join('');
    if (words.join('') === typedKey) return MATCH.exact;
    if (foodKey(name.split(',')[0]) === typedKey) return MATCH.qualified;
    if (text.startsWith(`${typed} `)) return MATCH.starts;
    if (text.startsWith(typed) || words.join('').startsWith(typedKey))
        return MATCH.begun;
    if (` ${text} `.includes(` ${typed} `)) return MATCH.contains;
    // Two words written as one, or one as two ("soy milk", "soymilk").
    const joined = words.slice(1).map((word, i) => words[i] + word);
    if (words.includes(typedKey) || joined.includes(typedKey))
        return MATCH.contains;
    const parts = [...words, ...joined];
    if (typedWords.every((part) => parts.some((word) => word.startsWith(part))))
        return MATCH.words;
    if (name.toLowerCase().includes(query.trim().toLowerCase()))
        return MATCH.inside;

    // With slips: every typed word close to the start of one of the name's,
    // beginning with the same letter (a first letter is rarely mistyped).
    let typos = 0;
    let first = true;
    for (const part of typedWords) {
        const slips = parts.map((word) =>
            word[0] === part[0] ? typosToStart(part, word) : NO_MATCH,
        );
        const fewest = Math.min(...slips);
        if (fewest > allowedTypos(part)) return NO_MATCH;
        typos += fewest;
        const at = slips.indexOf(fewest);
        first &&= at === 0 || at === words.length;
    }
    return typos * TYPO + (first ? MATCH.begun : MATCH.words);
}

/** Whether a name matches what was typed, slips allowed. */
export function matchesSearch(name: string, query: string): boolean {
    return searchCloseness(name, query) < NO_MATCH;
}

/**
 * Closest matches first; equally close ones keep their order, `familiar`
 * foods (the person's own, everyday ones) before the rest. While a word may
 * still be unfinished, foods beginning with it count as starting with it
 * ("Rolled oats" before "Hard rolls" for "roll"); once it is a food by
 * itself ("egg"), they come after foods containing it.
 */
export function rankByCloseness<T>(
    items: T[],
    query: string,
    nameOf: (item: T) => string,
    familiar: (item: T) => boolean = () => false,
): T[] {
    const scores = items.map((item) => searchCloseness(nameOf(item), query));
    const isFood = scores.some((score) => score <= MATCH.qualified);
    return items
        .map((item, index) => ({
            item,
            index,
            familiar: familiar(item),
            score:
                scores[index] !== MATCH.begun
                    ? scores[index]
                    : isFood
                      ? MATCH.begunOther
                      : MATCH.starts,
        }))
        .sort(
            (a, b) =>
                a.score - b.score ||
                Number(b.familiar) - Number(a.familiar) ||
                a.index - b.index,
        )
        .map(({ item }) => item);
}

/**
 * The foods held here that match, closest first, one per name. Slips are
 * allowed only when nothing matches as typed, so "beef" never offers "Beet".
 */
export function findFoods<T>(
    items: T[],
    query: string,
    nameOf: (item: T) => string,
    limit: number,
): T[] {
    const seen = new Set<string>();
    const found = items.filter((item) => {
        const key = foodKey(nameOf(item));
        if (seen.has(key) || !matchesSearch(nameOf(item), query)) return false;
        seen.add(key);
        return true;
    });
    const asTyped = found.filter(
        (item) => searchCloseness(nameOf(item), query) < TYPO,
    );
    return rankByCloseness(
        asTyped.length ? asTyped : found,
        query,
        nameOf,
    ).slice(0, limit);
}
