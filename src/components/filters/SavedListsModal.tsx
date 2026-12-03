"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, FolderPlus, Bookmark, Mail, Phone, UserRound } from "lucide-react";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

export interface SavedList {
  id: string;
  name: string;
  profile_count?: number;
}

export type ContactSaveOption = "phone" | "email" | "both";

interface SavedListsModalProps {
  fixedContactOption?: ContactSaveOption;
  canSaveEmail?: boolean;
  canSavePhone?: boolean;
  open: boolean;
  lists: SavedList[];
  selectedCount: number;
  isCompanySave: boolean;
  loadingLists: boolean;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSaveExisting: (listId: string, contactOption?: ContactSaveOption) => void;
  onCreateAndSave: (name: string, contactOption?: ContactSaveOption) => void;
}

const contactOptions: { value: ContactSaveOption; label: string; description: string; icon: typeof Phone }[] = [
  { value: "phone", label: "Phone number", description: "Save phone contact details", icon: Phone },
  { value: "email", label: "Email", description: "Save email contact details", icon: Mail },
  { value: "both", label: "Phone and email", description: "Save both contact details", icon: UserRound },
];

export default function SavedListsModal({
  fixedContactOption,
  canSaveEmail,
  canSavePhone,
  open,
  lists,
  selectedCount,
  isCompanySave,
  loadingLists,
  saving,
  error,
  onClose,
  onSaveExisting,
  onCreateAndSave,
}: SavedListsModalProps) {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [selectedListId, setSelectedListId] = useState("");
  const [newListName, setNewListName] = useState("");
  const [contactOption, setContactOption] = useState<ContactSaveOption | "">("");

  useEffect(() => {
  if (open) {
    setMode("existing");
    setSelectedListId("");
    setNewListName("");
    setContactOption(fixedContactOption ?? (canSaveEmail === true && canSavePhone === false ? "email" : canSaveEmail === false && canSavePhone === true ? "phone" : ""));
  }
}, [open, fixedContactOption, canSaveEmail, canSavePhone]);

  if (!open || typeof document === "undefined") return null;

  function handleSubmit() {
    if (!isCompanySave && !contactOption) return;
    if (contactOption === "email" && canSaveEmail === false) return;
    if (contactOption === "phone" && canSavePhone === false) return;
    if (contactOption === "both" && (canSaveEmail === false || canSavePhone === false)) return;
    if (mode === "existing") {
      if (selectedListId) onSaveExisting(selectedListId, contactOption || undefined);
      return;
    }
    if (newListName.trim()) onCreateAndSave(newListName.trim(), contactOption || undefined);
  }

  const hasTarget = mode === "existing" ? Boolean(selectedListId) : Boolean(newListName.trim());
  const contactOptionAllowed = contactOption === "email"
    ? canSaveEmail !== false
    : contactOption === "phone"
      ? canSavePhone !== false
      : contactOption === "both"
        ? canSaveEmail !== false && canSavePhone !== false
        : false;
  const canSubmit = !saving && !loadingLists && hasTarget && (isCompanySave || (Boolean(contactOption) && contactOptionAllowed));

  return createPortal((
    <div
      className="saved-list-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section className="saved-list-modal" role="dialog" aria-modal="true" aria-labelledby="saved-list-modal-title">
        <header className="saved-list-modal-header">
          <div className="saved-list-modal-heading-icon"><Bookmark size={18} /></div>
          <div className="saved-list-modal-heading">
            <h2 id="saved-list-modal-title">Save to a list</h2>
            <p>Save {selectedCount} selected {selectedCount === 1 ? "item" : "items"}.</p>
          </div>
          <button type="button" className="saved-list-modal-close" onClick={onClose} disabled={saving} aria-label="Close"><X size={19} /></button>
        </header>

        <div className="saved-list-modal-tabs" role="tablist" aria-label="List destination">
          <button type="button" role="tab" aria-selected={mode === "existing"} className={mode === "existing" ? "active" : ""} onClick={() => setMode("existing")} disabled={saving}>Existing list</button>
          <button type="button" role="tab" aria-selected={mode === "new"} className={mode === "new" ? "active" : ""} onClick={() => setMode("new")} disabled={saving}>Create new list</button>
        </div>

        <div className="saved-list-modal-content">
          {mode === "existing" ? (
            <>
              <label className="saved-list-modal-label" htmlFor="saved-list-select">Choose a list</label>
              {loadingLists ? <div className="saved-list-modal-hint"><BlueCircleLoader size={14} label="Loading saved lists" /></div> : lists.length === 0 ? (
                <p className="saved-list-modal-hint">You don’t have any saved lists yet. Create your first list.</p>
              ) : (
                <select id="saved-list-select" className="saved-list-modal-field" value={selectedListId} onChange={(event) => setSelectedListId(event.target.value)} disabled={saving}>
                  <option value="">Select a list</option>
                  {lists.map((list) => <option key={list.id} value={list.id}>{list.name}{typeof list.profile_count === "number" ? ` (${list.profile_count} items)` : ""}</option>)}
                </select>
              )}
            </>
          ) : (
            <>
              <label className="saved-list-modal-label" htmlFor="new-saved-list-name">New list name</label>
              <input id="new-saved-list-name" className="saved-list-modal-field" type="text" value={newListName} onChange={(event) => setNewListName(event.target.value)} maxLength={150} placeholder="e.g. Marketing Managers" disabled={saving} onKeyDown={(event) => { if (event.key === "Enter" && canSubmit) handleSubmit(); }} />
            </>
          )}

          {(!isCompanySave || Boolean(fixedContactOption) || canSaveEmail !== undefined || canSavePhone !== undefined) && (
<fieldset
  className="saved-list-contact-options"
  disabled={saving || Boolean(fixedContactOption)}
>              <legend>Contact details to include <span>Required</span></legend>
             <p className="saved-list-modal-hint">
  {fixedContactOption
  ? `Your CSV enrichment selection (${fixedContactOption === "both" ? "Phone and email" : fixedContactOption === "email" ? "Email" : "Phone"}) will be used when saving.`
  : `Choose what contact information to save with these ${isCompanySave ? "companies" : "people"}.`}
</p>
              <div className="saved-list-contact-option-list">
                {contactOptions.map(({ value, label, description, icon: Icon }) => (
                  <label key={value} className={`saved-list-contact-option${contactOption === value ? " selected" : ""}`}>
                    <input type="radio" name="saved-list-contact-option" value={value} checked={contactOption === value} disabled={Boolean(fixedContactOption) || (value === "email" && canSaveEmail === false) || (value === "phone" && canSavePhone === false) || (value === "both" && (canSaveEmail === false || canSavePhone === false))} onChange={() => setContactOption(value)} />
                    <span className="saved-list-contact-option-icon"><Icon size={16} /></span>
                    <span className="saved-list-contact-option-copy"><strong>{label}</strong><small>{description}</small></span>
                    {value === "email" && canSaveEmail === false && <small className="saved-list-credit-error">Not enough email credits.</small>}
                    {value === "phone" && canSavePhone === false && <small className="saved-list-credit-error">Not enough phone credits.</small>}
                    {value === "both" && (canSaveEmail === false || canSavePhone === false) && <small className="saved-list-credit-error">Not enough {canSaveEmail === false && canSavePhone === false ? "email or phone" : canSaveEmail === false ? "email" : "phone"} credits to save both.</small>}
                    <span className="saved-list-contact-radio" aria-hidden="true" />
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>

        {error && <p className="saved-list-modal-error" role="alert">{error}</p>}

        <footer className="saved-list-modal-footer">
          <button type="button" className="saved-list-modal-cancel" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="saved-list-modal-submit" onClick={handleSubmit} disabled={!canSubmit}>
            {saving ? <BlueCircleLoader size={14} label="Saving items" /> : <>{mode === "new" ? <FolderPlus size={16} /> : <Bookmark size={16} />} Save items</>}
          </button>
        </footer>
      </section>
    </div>
  ), document.body);
}
