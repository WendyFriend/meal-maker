import type { ReactNode, Ref } from 'react';
import Brand from '../components/Brand';
import EditIcon from '../components/EditIcon';
import {
    CancelButton,
    ConfirmButton,
} from '../components/ConfirmCancelButtons';
import { pageConfig, subPageParent, tabLabels, type Page } from './pages';

/** Header ✕ / ✓ for an edit that is not a form (e.g. a My Diary meal). */
export type HeaderEditActions = {
    title: string;
    saving: boolean;
    cancelLabel: string;
    saveLabel: string;
    savingLabel: string;
    onCancel: () => void;
    onSave: () => void;
};

type PageHeaderProps = {
    currentPage: Page;
    themed: boolean;
    editor?: {
        formId: string;
        subject: 'ingredient' | 'meal';
        saving: boolean;
    };
    /** Replaces the header with ✕ title ✓ while something is edited. */
    editActions?: HeaderEditActions;
    onBack: () => void;
    onEdit?: () => void;
    onOpenMenu: () => void;
    onSignOut: () => void;
    menuOpen: boolean;
    menuButtonRef: Ref<HTMLButtonElement>;
    showMenu?: boolean;
    /** The right of a sub-page's header, e.g. a recipe's Share. */
    trailing?: ReactNode;
};

export default function PageHeader({
    currentPage,
    themed,
    editor,
    editActions,
    onBack,
    onEdit,
    onOpenMenu,
    onSignOut,
    menuOpen,
    menuButtonRef,
    showMenu = true,
    trailing,
}: PageHeaderProps) {
    const config = pageConfig[currentPage];
    // Main tabs with their own large title (not Discover): on phones the
    // title starts the page, as in Apple's apps, so the brand bar goes and
    // an edit bar floats over the top instead of pushing the page down.
    const titledTab = config.type === 'main' && currentPage !== 'meal-maker';
    // Sub-pages go back to a tab; phones name it beside the ‹, as iOS does.
    const parent = subPageParent[currentPage];
    const backLabel = parent && tabLabels[parent];
    // Editing a My Diary meal confirms from the header, like an iOS
    // navigation bar in edit mode, leaving the meal itself uncluttered.
    // The header is part of the edit, so tapping it never saves on leave.
    if (editActions) {
        return (
            <header
                className={`page-header page-header-create-recipe page-header-name-edit${titledTab ? ' page-header-overlay' : ''}`}
                data-part-of-edit=""
            >
                <div className="page-header-inner">
                    <CancelButton
                        key="cancel-header-edit"
                        disabled={editActions.saving}
                        label={editActions.cancelLabel}
                        title="Cancel changes"
                        onClick={editActions.onCancel}
                    />
                    <span className="page-header-create-title">
                        {editActions.title}
                    </span>
                    <ConfirmButton
                        key="save-header-edit"
                        disabled={editActions.saving}
                        busy={editActions.saving}
                        label={
                            editActions.saving
                                ? editActions.savingLabel
                                : editActions.saveLabel
                        }
                        title="Save changes"
                        onClick={editActions.onSave}
                    />
                </div>
            </header>
        );
    }
    // Renaming a recipe or plan meal confirms from the header, like an iOS navigation bar,
    // so the name field keeps the heading's width. A tap elsewhere saves the
    // name (save on leave); the header is part of the edit.
    if (
        (currentPage === 'recipe-detail' ||
            currentPage === 'plan-meal-detail') &&
        editor
    ) {
        return (
            <header
                className="page-header page-header-create-recipe page-header-name-edit"
                data-part-of-edit=""
            >
                <div className="page-header-inner">
                    <CancelButton
                        key="cancel-name-edit"
                        type="reset"
                        form={editor.formId}
                        disabled={editor.saving}
                        label="Cancel name changes"
                        title="Cancel changes"
                    />
                    <span className="page-header-create-title">Edit Name</span>
                    <ConfirmButton
                        key="save-name-edit"
                        type="submit"
                        form={editor.formId}
                        disabled={editor.saving}
                        busy={editor.saving}
                        label={
                            editor.saving
                                ? 'Saving name changes'
                                : 'Save name changes'
                        }
                        title="Save changes"
                    />
                </div>
            </header>
        );
    }
    const createForm =
        currentPage === 'create-recipe'
            ? {
                  formId: 'create-recipe-form',
                  cancelLabel: 'Cancel creating recipe',
                  saveLabel: 'Save recipe',
              }
            : undefined;
    if (createForm) {
        return (
            <header className="page-header page-header-create-recipe">
                <div className="page-header-inner">
                    <CancelButton
                        onClick={onBack}
                        label={createForm.cancelLabel}
                    />
                    <span className="page-header-create-title">
                        {config.title}
                    </span>
                    <ConfirmButton
                        type="submit"
                        form={createForm.formId}
                        label={createForm.saveLabel}
                    />
                </div>
            </header>
        );
    }
    return (
        <header
            className={`page-header ${themed ? 'page-header-meal-maker' : ''}${titledTab && !editor && !onEdit ? ' page-header-titled-tab' : ''}${config.type === 'sub' ? ' page-header-sub' : ''}`}
        >
            <div className="page-header-inner">
                {editor ? (
                    <CancelButton
                        type="reset"
                        form={editor.formId}
                        className="page-header-cancel"
                        disabled={editor.saving}
                        label="Cancel editing"
                    />
                ) : (
                    config.type !== 'main' && (
                        <button
                            key="back"
                            type="button"
                            className="page-header-back"
                            onClick={onBack}
                            aria-label="Back"
                        >
                            <span aria-hidden="true">‹</span>
                            {backLabel && (
                                <span
                                    className="page-header-back-label"
                                    aria-hidden="true"
                                >
                                    {backLabel}
                                </span>
                            )}
                        </button>
                    )
                )}

                <Brand className="page-header-brand" />

                {editor ? (
                    <ConfirmButton
                        key="save-detail"
                        type="submit"
                        form={editor.formId}
                        className="page-header-confirm"
                        disabled={editor.saving}
                        busy={editor.saving}
                        label={
                            editor.saving
                                ? 'Saving changes'
                                : `Save ${editor.subject}`
                        }
                        title={`Save ${editor.subject}`}
                    />
                ) : onEdit ? (
                    <button
                        key="edit-detail"
                        type="button"
                        className="edit-icon-button page-header-save"
                        aria-label={`Edit ${currentPage === 'ingredient-detail' ? 'ingredient' : 'meal'}`}
                        title={`Edit ${currentPage === 'ingredient-detail' ? 'ingredient' : 'meal'}`}
                        onClick={(event) => {
                            event.preventDefault();
                            onEdit();
                        }}
                    >
                        <EditIcon />
                    </button>
                ) : config.type === 'main' && showMenu ? (
                    <button
                        ref={menuButtonRef}
                        type="button"
                        className="page-header-menu"
                        onClick={onOpenMenu}
                        aria-label="Open navigation menu"
                        aria-expanded={menuOpen}
                        aria-controls="sidebar"
                    >
                        <span className="menu-icon" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                        </span>
                    </button>
                ) : config.type !== 'main' &&
                  currentPage !== 'recipe-detail' &&
                  currentPage !== 'plan-meal-detail' &&
                  currentPage !== 'weekly-report' ? (
                    <div className="page-header-actions">
                        <button
                            type="button"
                            className="page-header-signout"
                            onClick={onSignOut}
                        >
                            Log out
                        </button>
                    </div>
                ) : (
                    (trailing ?? null)
                )}
            </div>
        </header>
    );
}
