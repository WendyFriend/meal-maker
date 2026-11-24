import type { Ref } from 'react';
import type { DetailEditorHandle } from './components/DetailEditorHandle';
import type { UserIngredient } from '../shared/types/types';
import IngredientPage from './IngredientPage';
import type { PhotoActions } from './components/PhotoPicker';

export default function IngredientDetail({
    ingredient,
    ref,
    onUpdate,
    onEditorStateChange,
    photoActions,
}: {
    photoActions?: PhotoActions;
    ref?: Ref<DetailEditorHandle>;
    ingredient: UserIngredient;
    onUpdate: (id: string, ingredient: UserIngredient) => Promise<void>;
    onEditorStateChange: (state: { editing: boolean; saving: boolean }) => void;
}) {
    return (
        <IngredientPage
            ref={ref}
            ingredient={ingredient}
            onEditorStateChange={onEditorStateChange}
            photoActions={photoActions}
            onSave={(updated) =>
                onUpdate(ingredient.ingredientId, {
                    ...updated,
                    ingredientId: ingredient.ingredientId,
                })
            }
        />
    );
}
