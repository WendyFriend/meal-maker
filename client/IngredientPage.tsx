import type { DetailEditorHandle } from './components/DetailEditorHandle';
import {
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
    type Ref,
    type FormEvent,
} from 'react';
import type {
    IngredientInfo,
    IngredientNutrition,
    PhotoSet,
} from '../shared/types/types';
import IngredientNutritionContent from './meal-generator/components/IngredientNutritionContent';
import IngredientThumbnail from './meal-generator/components/IngredientThumbnail';
import PhotoPicker, { type PhotoActions } from './components/PhotoPicker';
import type { NutritionFieldId } from './meal-generator/components/NutritionField';
import {
    MACRO_FIELDS as fields,
    labelFormValues,
} from './meal-generator/components/nutritionForm';
import {
    LabelScanButton,
    LabelScanCamera,
    LabelScanFailed,
    LabelScanReading,
    LabelScanToast,
} from './components/LabelScan';
import { NutritionFixOptions } from './meal-generator/components/NutritionFixMenu';
import { useLabelScan } from './hooks/useLabelScan';
import { withNewPhotos } from './services/photoService';
import './IngredientDetail.css';
import type { MicronutrientKey } from '../shared/micronutrients';
const requiredFields = new Set<NutritionFieldId>([
    'caloriesPer100g',
    'proteinPer100g',
    'carbohydratePer100g',
    'fatPer100g',
]);
type Draft = {
    name: string;
    values: Record<NutritionFieldId, string>;
    micronutrients: Partial<Record<MicronutrientKey, string>>;
};

export default function IngredientPage({
    ingredient,
    ref,
    onSave,
    creating = false,
    onCancel,
    findExistingIngredient,
    onEditorStateChange,
    labelPhoto,
    photoActions,
}: {
    /** Saves the food's photos; a saved food only. */
    photoActions?: PhotoActions;
    onEditorStateChange: (state: { editing: boolean; saving: boolean }) => void;
    /** A nutrition label photo to read into the new ingredient's form. */
    labelPhoto?: string;
    ref?: Ref<DetailEditorHandle>;
    ingredient: IngredientInfo;
    onSave: (ingredient: IngredientNutrition) => Promise<void>;
    creating?: boolean;
    onCancel?: () => void;
    findExistingIngredient?: (name: string) => string | undefined;
}) {
    const [draft, setDraft] = useState<Draft | null>(() =>
        creating
            ? {
                  name: ingredient.name,
                  values: Object.fromEntries(
                      fields.map((field) => [
                          field,
                          ingredient.name && ingredient[field] !== undefined
                              ? String(ingredient[field])
                              : '',
                      ]),
                  ) as Draft['values'],
                  micronutrients: {},
              }
            : null,
    );
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();
    const [camera, setCamera] = useState(false);
    // A new food's photos upload as they are picked and are saved with it,
    // as Create Recipe's; a saved food's save at once (photoActions).
    const [newPhotos, setNewPhotos] = useState<PhotoSet>({});
    const [uploadingPhotos, setUploadingPhotos] = useState(0);
    const newPhotoActions: PhotoActions = {
        add: async (picked) => {
            setUploadingPhotos((count) => count + 1);
            try {
                const next = await withNewPhotos(newPhotos, picked);
                setNewPhotos(next);
            } finally {
                setUploadingPhotos((count) => count - 1);
            }
        },
        change: async (next) => setNewPhotos(next),
    };
    // Why a label couldn't be read, shown in place of the numbers.
    const [scanError, setScanError] = useState<string | null>(null);
    // Label values fill the form for review; nothing saves until Save.
    const labelScan = useLabelScan({
        onFill: (nutrition) => {
            const { macros, micros } = labelFormValues(nutrition);
            setDraft(
                (current) =>
                    current && {
                        ...current,
                        values: { ...current.values, ...macros },
                        micronutrients: {
                            ...current.micronutrients,
                            ...micros,
                        },
                    },
            );
        },
        onError: setScanError,
    });
    const { read: readLabel } = labelScan;
    // Saving, saved, or still reading a label or uploading a photo.
    const cannotSave =
        saving || saved || labelScan.reading || uploadingPhotos > 0;
    const scannedPhoto = useRef<string>(undefined);
    useEffect(() => {
        if (!labelPhoto || !creating || scannedPhoto.current === labelPhoto)
            return;
        scannedPhoto.current = labelPhoto;
        void readLabel(labelPhoto);
    }, [labelPhoto, creating, readLabel]);

    function beginEdit() {
        setError(undefined);
        onEditorStateChange({ editing: true, saving: false });
        setDraft({
            name: ingredient.name,
            micronutrients: {},
            values: Object.fromEntries(
                fields.map((field) => [field, String(ingredient[field] ?? '')]),
            ) as Draft['values'],
        });
    }
    useImperativeHandle(ref, () => ({ edit: beginEdit }));
    function cancelEdit() {
        if (saving || saved) return;
        if (creating) {
            onCancel?.();
            return;
        }
        onEditorStateChange({ editing: false, saving: false });
        labelScan.reset();
        setScanError(null);
        setDraft(null);
        setError(undefined);
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!draft || cannotSave) return;
        const name = draft.name.trim();
        if (
            !name ||
            Object.values(draft.micronutrients).some(
                (value) =>
                    value.trim() !== '' &&
                    (!Number.isFinite(Number(value)) || Number(value) < 0),
            ) ||
            fields.some((field) => {
                const value = draft.values[field].trim();
                return (
                    (requiredFields.has(field) && !value) ||
                    (value !== '' &&
                        (!Number.isFinite(Number(value)) || Number(value) < 0))
                );
            })
        ) {
            setError(
                'Enter an ingredient name and valid, non-negative nutrition values.',
            );
            return;
        }
        const existing = findExistingIngredient?.(name);
        if (existing) {
            setError(`${existing} is already in your ingredients.`);
            return;
        }
        const updated = {
            ...ingredient,
            ...(creating && newPhotos),
            name,
            ...Object.fromEntries(
                fields.map((field) => [
                    field,
                    draft.values[field].trim() === ''
                        ? undefined
                        : Number(draft.values[field]),
                ]),
            ),
            ...Object.fromEntries(
                Object.entries(draft.micronutrients).map(([key, value]) => [
                    key,
                    value.trim() === '' ? undefined : Number(value),
                ]),
            ),
        } as IngredientNutrition;
        setSaving(true);
        onEditorStateChange({ editing: true, saving: true });
        setError(undefined);
        try {
            await onSave(updated);
            if (creating) {
                setSaved(true);
                onEditorStateChange({ editing: true, saving: true });
            } else {
                labelScan.reset();
                setDraft(null);
                onEditorStateChange({ editing: false, saving: false });
            }
        } catch {
            onEditorStateChange({ editing: true, saving: false });
            setError(
                'Could not save your changes. Your edits are still here; please try again.',
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <section
            className={`ingredient-detail${draft ? ' ingredient-detail-editing' : ''}`}
            tabIndex={-1}
            aria-label={creating ? 'Add food' : `${ingredient.name} nutrition`}
        >
            <form
                id="ingredient-detail-form"
                onSubmit={save}
                onReset={(event) => {
                    event.preventDefault();
                    cancelEdit();
                }}
                aria-busy={saving}
            >
                {error && (
                    <p className="ingredient-detail-error" role="alert">
                        {error}
                    </p>
                )}
                <IngredientNutritionContent
                    ingredient={ingredient}
                    servingWeight={ingredient.servingWeight}
                    overview
                    picture={
                        // As Recipe Detail: the food's own picture with a
                        // quiet "Add photo" line until there is a photo,
                        // which then takes its place, and while editing
                        // the label scan on that line (IngredientDetail.css).
                        <>
                            <IngredientThumbnail
                                name={draft?.name || ingredient.name}
                                fdcId={ingredient.nutritionSource?.fdcId}
                                generic={ingredient.servingWeight !== undefined}
                                size="full"
                            />
                            {(creating || photoActions) && (
                                <PhotoPicker
                                    label="food"
                                    photos={creating ? newPhotos : ingredient}
                                    disabled={saving || saved}
                                    actions={
                                        creating
                                            ? newPhotoActions
                                            : photoActions
                                    }
                                />
                            )}
                            {draft && (
                                <LabelScanButton
                                    disabled={saving || saved}
                                    hidden={
                                        labelScan.reading || Boolean(scanError)
                                    }
                                    onClick={() => setCamera(true)}
                                />
                            )}
                        </>
                    }
                    headingLevel="h1"
                    nutritionCover={
                        labelScan.reading ? (
                            <LabelScanReading />
                        ) : scanError ? (
                            <LabelScanFailed message={scanError}>
                                <NutritionFixOptions
                                    only={['label', 'values']}
                                    onChoose={(fix) => {
                                        setScanError(null);
                                        if (fix === 'label') setCamera(true);
                                    }}
                                />
                            </LabelScanFailed>
                        ) : undefined
                    }
                    editor={
                        draft
                            ? {
                                  ...draft,
                                  showRequiredMarkers: creating,
                                  disabled: saving || saved,
                                  micronutrients: {
                                      values: draft.micronutrients,
                                      disabled: saving || saved,
                                      onChange: (key, value) =>
                                          setDraft(
                                              (current) =>
                                                  current && {
                                                      ...current,
                                                      micronutrients: {
                                                          ...current.micronutrients,
                                                          [key]: value,
                                                      },
                                                  },
                                          ),
                                  },
                                  onNameChange: (name) =>
                                      setDraft(
                                          (current) =>
                                              current && { ...current, name },
                                      ),
                                  onValueChange: (field, value) =>
                                      setDraft(
                                          (current) =>
                                              current && {
                                                  ...current,
                                                  values: {
                                                      ...current.values,
                                                      [field]: value,
                                                  },
                                              },
                                      ),
                              }
                            : undefined
                    }
                />
                {draft && (
                    <div className="ingredient-detail-save-bar">
                        {/* Larger screens only; phones cancel with the header's ✕. */}
                        <button
                            type="reset"
                            className="ingredient-detail-cancel"
                            disabled={saving || saved}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="ingredient-detail-save"
                            disabled={cannotSave}
                        >
                            {saved ? 'Saved' : saving ? 'Saving…' : 'Save'}
                        </button>
                    </div>
                )}
            </form>
            {camera && (
                <LabelScanCamera
                    backLabel={
                        creating
                            ? 'Back to Add Ingredient'
                            : 'Back to ingredient'
                    }
                    onClose={() => setCamera(false)}
                    onPhoto={(photo) => {
                        setCamera(false);
                        setError(undefined);
                        setScanError(null);
                        void labelScan.read(photo, draft?.name);
                    }}
                />
            )}
            {labelScan.result && (
                <LabelScanToast
                    key={labelScan.result.id}
                    placement="floating"
                    result={labelScan.result}
                    onClose={labelScan.dismissResult}
                />
            )}
        </section>
    );
}
