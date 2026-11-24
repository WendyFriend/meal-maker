import { useState } from 'react';

/**
 * Lists keyed by ingredient name remount a row when it is renamed, which
 * would close the nutrition sheet the rename came from. A row renamed from
 * its sheet keeps its first name as the key while it still has the new name.
 */
export function useSheetRenameKeys() {
    const [renames, setRenames] = useState<
        Record<number, { from: string; to: string }>
    >({});
    return {
        keyName(index: number, name: string) {
            const rename = renames[index];
            return rename?.to === name ? rename.from : name;
        },
        renamed(index: number, from: string, to: string) {
            setRenames((current) => ({
                ...current,
                [index]: {
                    from:
                        current[index]?.to === from
                            ? current[index].from
                            : from,
                    to,
                },
            }));
        },
        /** After indices shift (a row removed) or a new list. */
        reset() {
            setRenames({});
        },
    };
}
