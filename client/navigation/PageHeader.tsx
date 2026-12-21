import type { ReactNode } from 'react';
import Brand from '../components/Brand';
import EditIcon from '../components/EditIcon';
import {
    CancelButton,
    ConfirmButton,
} from '../components/ConfirmCancelButtons';
import { pageConfig, subPageParent, tabLabels, type Page } from './pages';
import TopNavigation, { TopNavigationProfile } from './TopNavigation';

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
    /** Opens a main tab from the top tabs (tablets and desktops). */
    onNavigate: (page: Page) => void;
    /** The logo's target: Create's form, as Airbnb's logo goes home. */
    onHome: () => void;
    onSignOut: () => void;
    /** Shows the main tabs (signed in). */
    showMenu?: boolean;
    /** The signed-in email, for the Profile avatar beside the top tabs. */
    email?: string;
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
    onNavigate,
    onHome,
    onSignOut,
    showMenu = true,
    email,
    trailing,
}: PageHeaderProps) {
    const config = pageConfig[currentPage];
    // Main tabs with their own large title (not Create): on phones the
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
                    {/* A reset, so the form discards its draft (it then
                        leaves through its own onCancel). */}
                    <CancelButton
                        type="reset"
                        form={createForm.formId}
                        label={createForm.cancelLabel}
                    />
                    <span className="page-header-create-title">
                        {config.title}
                    </span>
                    {/* Wide screens save from the form's own card. */}
                    <ConfirmButton
                        type="submit"
                        form={createForm.formId}
                        label={createForm.saveLabel}
                        className="page-header-create-save"
                    />
                </div>
            </header>
        );
    }
    return (
        <header
            className={`page-header ${themed ? 'page-header-meal-maker' : ''}${titledTab && !editor && !onEdit ? ' page-header-titled-tab' : ''}${config.type === 'sub' ? ' page-header-sub' : ''}${showMenu ? ' page-header-with-tabs' : ''}`}
        >
            <div className="page-header-inner">
                {editor ? (
                    <>
                        <CancelButton
                            type="reset"
                            form={editor.formId}
                            className="page-header-cancel"
                            disabled={editor.saving}
                            label="Cancel editing"
                        />
                        {/* Larger screens confirm at the form's end, as a
                            website does, so the bar keeps its ‹ (which
                            leaves the edit like Cancel). */}
                        <button
                            key="back-editing"
                            type="reset"
                            form={editor.formId}
                            className="page-header-back page-header-back-editing"
                            disabled={editor.saving}
                            aria-label="Back"
                        >
                            <span aria-hidden="true">‹</span>
                        </button>
                    </>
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

                <button
                    type="button"
                    className="page-header-home"
                    aria-label="Meal Maker"
                    onClick={onHome}
                >
                    <Brand className="page-header-brand" />
                </button>

                {showMenu && (
                    <TopNavigation
                        currentPage={currentPage}
                        activePage={parent}
                        onNavigate={onNavigate}
                    />
                )}

                <div className="page-header-end">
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
                    ) : config.type !== 'main' &&
                      currentPage !== 'recipe-detail' &&
                      currentPage !== 'plan-meal-detail' &&
                      currentPage !== 'weekly-report' &&
                      currentPage !== 'theme' &&
                      currentPage !== 'daily-targets' &&
                      currentPage !== 'feedback' &&
                      currentPage !== 'plus' &&
                      currentPage !== 'donate' ? (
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
                    {showMenu && (
                        <TopNavigationProfile
                            email={email}
                            current={currentPage === 'profile'}
                            active={(parent ?? currentPage) === 'profile'}
                            onNavigate={onNavigate}
                        />
                    )}
                </div>
            </div>
        </header>
    );
}
