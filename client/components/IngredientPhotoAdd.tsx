import { useState } from 'react';
import type { NutritionLabelScan } from '../../shared/types/types';
import { canUse, recordUse } from '../plus/plus';
import { uploadPhoto } from '../services/photoService';
import {
    PhotoRequestError,
    shrinkPhoto,
    scanIngredientsPhoto,
    scanNutritionLabel,
    type ScannedIngredient,
} from '../services/nutritionPhotoService';
import {
    ActionSheetHeading,
    ActionSheetIcon,
    ActionSheetOptions,
} from './ActionSheet';
import SlidingSheet from './SlidingSheet';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { LISTING_QUERY } from '../utils/breakpoints';
import ActionToast from './ActionToast';
import { successToastColors } from './actionToastColors';
import IngredientCamera from './IngredientCamera';
import LoadingSpinner from './LoadingSpinner';

/**
 * A camera in the add-food field, for the food or its nutrition label.
 * Pressing it keeps the field focused, so nothing closes meanwhile.
 */
export function IngredientPhotoButton({
    disabled = false,
    onClick,
}: {
    disabled?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            className="ingredient-photo-add-button"
            aria-label="Add from a photo"
            title="Add from a photo"
            disabled={disabled}
            onPointerDown={(event) => event.preventDefault()}
            onClick={onClick}
        >
            <ActionSheetIcon symbol="camera" />
        </button>
    );
}

/**
 * The photo as the food's stored picture: a small copy (it shows at row
 * size), uploaded for an account, else (a guest, or offline) kept inline.
 * Loaded before it is used, so the row never shows it blank. Never fails.
 */
async function keptPicture(photo: string): Promise<string> {
    const small = await shrinkPhoto(photo, 320);
    let url = small;
    try {
        url = await uploadPhoto(await (await fetch(small)).blob());
        const image = new Image();
        image.src = url;
        await Promise.race([
            image.decode(),
            new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
    } catch {
        // The inline copy, or the URL as it is.
    }
    return url;
}

const sources = [
    { id: 'food', label: 'Take a photo', symbol: 'camera' },
    { id: 'label', label: 'Scan nutrition label', symbol: 'scan' },
] as const;

export type PhotoSource = (typeof sources)[number]['id'];
type Source = PhotoSource;

/** A photo being read, shown where its food will land. */
export type PhotoReading = { photo: string; source: PhotoSource };

/**
 * As Add Food: Take a photo (the food) or Scan nutrition label, then the
 * camera (its library button uploads a photo) and the reading. A label is
 * one food with the label's values and serving. A food photo adds the
 * foods Nutrition Lab finds, unless it turns out to be a label: a pack's
 * ingredients list must never become separate foods. Failures say so in a
 * toast; `onClose` runs once everything is gone.
 */
export function IngredientPhotoFlow({
    name,
    backLabel,
    onLabel,
    onFoods,
    onReading,
    onClose,
}: {
    /** The name typed so far, which helps read a label. */
    name: string;
    backLabel: string;
    /** The label read, with the photo kept as the food's picture. */
    onLabel: (scan: NutritionLabelScan, photoUrl: string) => void;
    onFoods: (foods: ScannedIngredient[]) => void;
    /**
     * The photo while it is read, then null. With it, the reading shows in
     * the list (where the food will appear) instead of in a toast.
     */
    onReading?: (reading: PhotoReading | null) => void;
    onClose: () => void;
}) {
    const [step, setStep] = useState<'choose' | Source | 'reading' | 'failed'>(
        'choose',
    );
    const [error, setError] = useState('');
    const [source, setSource] = useState<Source>('food');
    const wide = useMediaQuery(LISTING_QUERY);

    async function read(source: Source, photo: string) {
        // A few scans a week are free; Plus is unlimited.
        if (!canUse('scan')) {
            onClose();
            return;
        }
        setSource(source);
        setStep('reading');
        onReading?.({ photo, source });
        // Uploaded while the label is read, to stay the food's picture.
        const picture = keptPicture(photo);
        try {
            const label = await scanNutritionLabel(photo, name).catch(
                (failure: unknown) => {
                    // No label in a food photo: look for foods instead.
                    if (
                        source === 'food' &&
                        failure instanceof PhotoRequestError &&
                        failure.status === 422
                    )
                        return undefined;
                    throw failure;
                },
            );
            if (label) {
                onLabel(label, await picture);
            } else {
                const foods = await scanIngredientsPhoto(photo);
                if (!foods.length)
                    throw new Error('No food found. Try a closer photo.');
                onFoods(foods);
            }
            recordUse('scan');
            onReading?.(null);
            onClose();
        } catch (failure) {
            onReading?.(null);
            setError(
                failure instanceof Error && failure.message
                    ? failure.message
                    : 'Could not read the photo. Please try again.',
            );
            setStep('failed');
        }
    }

    if (step === 'choose')
        return (
            <SlidingSheet
                className={`action-sheet${wide ? ' action-sheet-wide' : ''}`}
                labelledBy="ingredient-photo-sheet-title"
                onClose={onClose}
                header={
                    <ActionSheetHeading
                        id="ingredient-photo-sheet-title"
                        title="Add from a Photo"
                        closeLabel="Close add from a photo"
                        onClose={onClose}
                    />
                }
            >
                <ActionSheetOptions options={[...sources]} onChoose={setStep} />
            </SlidingSheet>
        );
    if (step === 'food' || step === 'label')
        return (
            <IngredientCamera
                mode={step}
                backLabel={backLabel}
                continueLabel="Use photo"
                note={
                    step === 'label'
                        ? 'Its values are added as one food.'
                        : 'Each food found in it is added.'
                }
                onClose={onClose}
                onContinue={(photo) => void read(step, photo)}
            />
        );
    if (step === 'reading' && onReading) return null;
    return (
        <div role="status">
            <ActionToast
                placement="floating"
                message={
                    step === 'failed'
                        ? error
                        : source === 'label'
                          ? 'Reading label…'
                          : 'Reading photo…'
                }
                icon={
                    step === 'failed' ? null : (
                        <LoadingSpinner size="small" tone="inherit" />
                    )
                }
                colors={successToastColors}
                durationMs={step === 'failed' ? 3600 : undefined}
                onClose={step === 'failed' ? onClose : undefined}
            />
        </div>
    );
}
