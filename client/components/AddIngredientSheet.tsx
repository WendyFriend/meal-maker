import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { IngredientInfo, UserIngredient } from '../../shared/types/types';
import {
    foodSearchKey,
    ingredientFromFoodSearch,
    type FoodSearchResult,
} from '../services/foodSearchService';
import { useFoodDatabaseSearch } from '../hooks/useFoodDatabaseSearch';
import IngredientThumbnail from '../meal-generator/components/IngredientThumbnail';
import { commonQuickAddIngredients } from '../meal-generator/components/commonQuickAddIngredients';
import { normalizeIngredientName } from '../utils/Ingredient';
import SlidingSheet from './SlidingSheet';
import {
    ActionSheetHeading,
    ActionSheetIcon,
    ActionSheetOptions,
    type ActionSheetSymbol,
} from './ActionSheet';
import CheckIcon from './CheckIcon';
import ActionToast from './ActionToast';
import LoadingSpinner from './LoadingSpinner';
import {
    describeIngredientSaveError,
    type IngredientSaveFailure,
} from '../services/ingredientSaveError';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { LISTING_QUERY } from '../utils/breakpoints';
import './AddIngredientSheet.css';

type Option = 'search' | 'photo' | 'scan' | 'manual';

const options: { id: Option; label: string; symbol: ActionSheetSymbol }[] = [
    { id: 'search', label: 'Search from database', symbol: 'search' },
    { id: 'photo', label: 'Take a photo', symbol: 'camera' },
    { id: 'scan', label: 'Scan nutrition label', symbol: 'scan' },
    { id: 'manual', label: 'Enter manually', symbol: 'edit' },
];

type SearchOption = {
    key: string;
    name: string;
    ingredient?: IngredientInfo;
    food?: FoodSearchResult;
};

const commonFoods: SearchOption[] = Object.values(commonQuickAddIngredients)
    .flat()
    .map((ingredient) => ({
        key: `common:${normalizeIngredientName(ingredient.name)}`,
        name: ingredient.name,
        ingredient,
    }));

export default function AddIngredientSheet({
    onClose,
    onManual,
    onPhoto,
    onScan,
    onSearch,
    searching = false,
    savedIngredients,
    onDatabaseAdd,
    onDatabaseRemove,
    onRefreshSavedIngredients,
}: {
    onClose: () => void;
    onManual: () => void;
    onPhoto: () => void;
    onScan: () => void;
    onSearch: () => void;
    searching?: boolean;
    savedIngredients: UserIngredient[];
    onDatabaseAdd: (ingredient: IngredientInfo) => Promise<UserIngredient>;
    onDatabaseRemove: (ingredientId: string) => Promise<void>;
    onRefreshSavedIngredients?: () => void;
}) {
    const [query, setQuery] = useState('');
    const [pendingByName, setPendingByName] = useState<
        Record<string, 'add' | 'remove'>
    >({});
    const pendingNames = useRef(new Set<string>());
    const [recentlyAdded, setRecentlyAdded] = useState<
        Record<string, UserIngredient>
    >({});
    const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set());
    const [error, setError] = useState('');
    const [saveFailure, setSaveFailure] = useState<
        | (IngredientSaveFailure & {
              option: SearchOption;
              operation: 'add' | 'remove';
          })
        | undefined
    >();
    const [toast, setToast] = useState<{
        id: number;
        message: string;
        operation: 'add' | 'remove';
    }>();
    const nextToastId = useRef(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const wide = useMediaQuery(LISTING_QUERY);
    const searchKey = foodSearchKey(query);
    const matchingCommonFoods = commonFoods.filter(({ name }) =>
        normalizeIngredientName(name).includes(searchKey),
    );
    const database = useFoodDatabaseSearch(query, searching, {
        quietSpinner: matchingCommonFoods.length > 0,
    });
    useEffect(() => {
        if (!searching) return;
        const frame = window.requestAnimationFrame(() =>
            inputRef.current?.focus({ preventScroll: true }),
        );
        return () => window.cancelAnimationFrame(frame);
    }, [searching]);

    function savedRecord(name: string): UserIngredient | undefined {
        const key = normalizeIngredientName(name);
        const local = recentlyAdded[key];
        if (local && !removedIds.has(local.ingredientId)) return local;
        return savedIngredients.find(
            (ingredient) =>
                normalizeIngredientName(ingredient.name) === key &&
                !removedIds.has(ingredient.ingredientId),
        );
    }

    function beginPending(key: string, operation: 'add' | 'remove') {
        if (pendingNames.current.has(key)) return false;
        pendingNames.current.add(key);
        setPendingByName((current) => ({ ...current, [key]: operation }));
        return true;
    }

    function endPending(key: string) {
        pendingNames.current.delete(key);
        setPendingByName((current) => {
            const next = { ...current };
            delete next[key];
            return next;
        });
    }
    // The database's foods once they arrive (none is an answer too),
    // common foods meanwhile.
    const results: SearchOption[] =
        database.foods.length || (database.settled && !database.error)
            ? database.foods.map((food) => ({
                  key: `food:${food.fdcId}`,
                  name: food.name,
                  food,
              }))
            : matchingCommonFoods;
    const searchPending = database.pending;
    const searchError = database.error;

    async function add(option: SearchOption) {
        const { name } = option;
        const key = normalizeIngredientName(name);
        if (savedRecord(name) || !beginPending(key, 'add')) return;
        setError('');
        setSaveFailure(undefined);
        setToast(undefined);
        let ingredient: IngredientInfo;
        try {
            if (option.ingredient) ingredient = option.ingredient;
            else if (option.food)
                ingredient = ingredientFromFoodSearch(option.food);
            else throw new Error('No food selected.');
        } catch (cause) {
            setError(
                cause instanceof Error
                    ? cause.message
                    : 'Nutrition data is unavailable for this food.',
            );
            endPending(key);
            return;
        }
        try {
            const created = await onDatabaseAdd({ ...ingredient, name });
            setRecentlyAdded((current) => ({ ...current, [key]: created }));
            setRemovedIds((current) => {
                const next = new Set(current);
                next.delete(created.ingredientId);
                return next;
            });
            setToast({
                id: ++nextToastId.current,
                message: `${name} added.`,
                operation: 'add',
            });
        } catch (cause) {
            setSaveFailure({
                ...describeIngredientSaveError(cause, name),
                option,
                operation: 'add',
            });
        } finally {
            endPending(key);
        }
    }

    async function remove(option: SearchOption, ingredient: UserIngredient) {
        const { name } = option;
        const key = normalizeIngredientName(name);
        if (!beginPending(key, 'remove')) return;
        setError('');
        setSaveFailure(undefined);
        setToast(undefined);
        try {
            await onDatabaseRemove(ingredient.ingredientId);
            setRemovedIds((current) =>
                new Set(current).add(ingredient.ingredientId),
            );
            setRecentlyAdded((current) => {
                const next = { ...current };
                delete next[key];
                return next;
            });
            setToast({
                id: ++nextToastId.current,
                message: `${name} removed.`,
                operation: 'remove',
            });
        } catch (cause) {
            setSaveFailure({
                ...describeIngredientSaveError(cause, name, 'remove'),
                option,
                operation: 'remove',
            });
        } finally {
            endPending(key);
        }
    }

    function retryFailure() {
        if (!saveFailure) return;
        if (saveFailure.operation === 'add') {
            void add(saveFailure.option);
            return;
        }
        const record = savedRecord(saveFailure.option.name);
        if (record) void remove(saveFailure.option, record);
    }

    function search(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        inputRef.current?.blur();
    }

    function choose(id: Option) {
        if (id === 'search') onSearch();
        if (id === 'photo') onPhoto();
        if (id === 'scan') onScan();
        if (id === 'manual') onManual();
    }

    return (
        <SlidingSheet
            className={`action-sheet add-ingredient-sheet${searching ? ' add-ingredient-sheet-search' : ''}${wide ? ' action-sheet-wide add-ingredient-sheet-wide' : ''}`}
            labelledBy="add-ingredient-sheet-title"
            onClose={onClose}
            header={
                <ActionSheetHeading
                    id="add-ingredient-sheet-title"
                    title={searching ? 'Search foods' : 'Add Food'}
                    closeLabel={
                        searching ? 'Close food search' : 'Close add food'
                    }
                    onClose={onClose}
                />
            }
        >
            {searching ? (
                <div className="add-ingredient-database">
                    <form onSubmit={search}>
                        <div className="add-ingredient-database-field">
                            <span
                                className="add-ingredient-database-search-icon"
                                aria-hidden="true"
                            >
                                <ActionSheetIcon symbol="search" />
                            </span>
                            <input
                                ref={inputRef}
                                id="add-ingredient-search"
                                type="search"
                                aria-label="Search foods"
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setError('');
                                    setSaveFailure(undefined);
                                }}
                                placeholder="Search ingredients..."
                                autoComplete="off"
                                enterKeyHint="search"
                            />
                            {query && (
                                <button
                                    type="button"
                                    aria-label="Clear search"
                                    onClick={() => {
                                        setQuery('');
                                        inputRef.current?.focus();
                                    }}
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    </form>
                    <div
                        className="add-ingredient-database-results"
                        aria-label="Food results"
                    >
                        {results.map((option) => {
                            const { name } = option;
                            const key = normalizeIngredientName(name);
                            const selectedRecord = savedRecord(name);
                            const operation = pendingByName[key];
                            const selected =
                                operation === 'add' ||
                                (operation !== 'remove' &&
                                    Boolean(selectedRecord));
                            const isPending = Boolean(operation);
                            return (
                                <div
                                    className="add-ingredient-database-row"
                                    key={option.key}
                                >
                                    <IngredientThumbnail
                                        name={name}
                                        size={64}
                                        fdcId={
                                            option.food?.fdcId ??
                                            option.ingredient?.nutritionSource
                                                ?.fdcId
                                        }
                                    />
                                    <span className="add-ingredient-database-name">
                                        {name}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label={
                                            isPending
                                                ? `${operation === 'add' ? 'Adding' : 'Removing'} ${name}`
                                                : selected
                                                  ? `Remove ${name} from My Foods`
                                                  : `Add ${name}`
                                        }
                                        aria-pressed={selected}
                                        aria-busy={isPending}
                                        disabled={isPending}
                                        onClick={() => {
                                            if (selectedRecord)
                                                void remove(
                                                    option,
                                                    selectedRecord,
                                                );
                                            else void add(option);
                                        }}
                                        className={
                                            selected
                                                ? 'add-ingredient-database-added'
                                                : ''
                                        }
                                    >
                                        <span
                                            className="add-ingredient-row-symbol"
                                            key={selected ? 'saved' : 'add'}
                                        >
                                            {selected ? <CheckIcon /> : '+'}
                                        </span>
                                        {isPending && (
                                            <LoadingSpinner
                                                size="small"
                                                tone="inherit"
                                            />
                                        )}
                                    </button>
                                </div>
                            );
                        })}
                        {database.spinning && (
                            <div
                                className="add-ingredient-search-loading"
                                role="status"
                                aria-label="Searching foods"
                            >
                                <LoadingSpinner size="medium" />
                            </div>
                        )}
                        {!searchPending && searchError && (
                            <div
                                className="add-ingredient-search-retry"
                                role="alert"
                            >
                                <span>{searchError}</span>
                                <button type="button" onClick={database.retry}>
                                    Retry
                                </button>
                            </div>
                        )}
                        {!searchPending &&
                            !searchError &&
                            results.length === 0 && (
                                <p className="add-ingredient-search-note">
                                    No foods found. Try another name.
                                </p>
                            )}
                    </div>
                    {error && (
                        <p className="add-ingredient-search-error" role="alert">
                            {error}
                        </p>
                    )}
                    {saveFailure && (
                        <div
                            className="add-ingredient-database-error"
                            role="alert"
                        >
                            <div className="add-ingredient-database-error-main">
                                <span>{saveFailure.message}</span>
                                {saveFailure.action === 'retry' && (
                                    <button
                                        type="button"
                                        onClick={retryFailure}
                                    >
                                        Try again
                                    </button>
                                )}
                                {saveFailure.action === 'refresh' &&
                                    onRefreshSavedIngredients && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                onRefreshSavedIngredients();
                                                setSaveFailure(undefined);
                                            }}
                                        >
                                            Refresh list
                                        </button>
                                    )}
                            </div>
                            {saveFailure.diagnostic && (
                                <details>
                                    <summary>Details</summary>
                                    <code>{saveFailure.diagnostic}</code>
                                </details>
                            )}
                        </div>
                    )}
                    {toast && (
                        <ActionToast
                            key={toast.id}
                            message={toast.message}
                            icon={
                                toast.operation === 'add' ? <CheckIcon /> : '−'
                            }
                            onClose={() =>
                                setToast((current) =>
                                    current?.id === toast.id
                                        ? undefined
                                        : current,
                                )
                            }
                        />
                    )}
                </div>
            ) : (
                <ActionSheetOptions options={options} onChoose={choose} />
            )}
        </SlidingSheet>
    );
}
