
"use client";

import { useEffect, useState } from "react";
import { X, FolderPlus, Bookmark, LoaderCircle } from "lucide-react";

export interface SavedList {
  id: string;
  name: string;
  profile_count?: number;
}

interface SavedListsModalProps {
  open: boolean;
  lists: SavedList[];
  selectedCount: number;
  loadingLists: boolean;
  saving: boolean;
  error: string;
  onClose: () => void;
  onSaveExisting: (listId: string) => void;
  onCreateAndSave: (name: string) => void;
}

export default function SavedListsModal({
  open,
  lists,
  selectedCount,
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

  useEffect(() => {
    if (open) {
      setMode("existing");
      setSelectedListId("");
      setNewListName("");
    }
  }, [open]);

  if (!open) return null;

  function handleSubmit() {
    if (mode === "existing") {
      if (!selectedListId) return;

      onSaveExisting(selectedListId);
      return;
    }

    if (!newListName.trim()) return;

    onCreateAndSave(newListName.trim());
  }

  const canSubmit =
    !saving &&
    !loadingLists &&
    (mode === "existing"
      ? Boolean(selectedListId)
      : Boolean(newListName.trim()));

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "rgba(15, 23, 42, 0.48)",
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-list-modal-title"
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#fff",
          borderRadius: 16,
          padding: 24,
          boxShadow: "0 24px 70px rgba(0,0,0,0.2)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
          }}
        >
          <div>
            <h2
              id="saved-list-modal-title"
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 700,
                color: "#111827",
              }}
            >
              Save to a list
            </h2>

            <p
              style={{
                margin: "7px 0 0",
                color: "#6b7280",
                fontSize: 14,
              }}
            >
              Save {selectedCount} selected{" "}
              {selectedCount === 1 ? "item" : "items"}.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            style={{
              border: 0,
              background: "transparent",
              color: "#6b7280",
              cursor: saving ? "not-allowed" : "pointer",
              padding: 4,
            }}
          >
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            marginTop: 24,
            padding: 4,
            background: "#f3f4f6",
            borderRadius: 10,
          }}
        >
          <button
            type="button"
            onClick={() => setMode("existing")}
            disabled={saving}
            style={{
              flex: 1,
              padding: "10px 12px",
              border: 0,
              borderRadius: 8,
              background: mode === "existing" ? "#fff" : "transparent",
              color: mode === "existing" ? "#111827" : "#6b7280",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              boxShadow:
                mode === "existing"
                  ? "0 1px 3px rgba(0,0,0,0.08)"
                  : "none",
            }}
          >
            Existing list
          </button>

          <button
            type="button"
            onClick={() => setMode("new")}
            disabled={saving}
            style={{
              flex: 1,
              padding: "10px 12px",
              border: 0,
              borderRadius: 8,
              background: mode === "new" ? "#fff" : "transparent",
              color: mode === "new" ? "#111827" : "#6b7280",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
              boxShadow:
                mode === "new"
                  ? "0 1px 3px rgba(0,0,0,0.08)"
                  : "none",
            }}
          >
            Create new list
          </button>
        </div>

        <div style={{ marginTop: 22 }}>
          {mode === "existing" ? (
            <>
              <label
                htmlFor="saved-list-select"
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#374151",
                }}
              >
                Choose a list
              </label>

              {loadingLists ? (
                <p style={{ color: "#6b7280", fontSize: 14 }}>
                  Loading your lists...
                </p>
              ) : lists.length === 0 ? (
                <p style={{ color: "#6b7280", fontSize: 14 }}>
                  You don't have any saved lists yet. Create your first list.
                </p>
              ) : (
                <select
                  id="saved-list-select"
                  value={selectedListId}
                  onChange={(event) =>
                    setSelectedListId(event.target.value)
                  }
                  disabled={saving}
                  style={{
                    width: "100%",
                    padding: 12,
                    border: "1px solid #d1d5db",
                    borderRadius: 9,
                    background: "#fff",
                    color: "#111827",
                    fontSize: 14,
                  }}
                >
                  <option value="">Select a list</option>

                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                      {typeof list.profile_count === "number"
                        ? ` (${list.profile_count} items)`
                        : ""}
                    </option>
                  ))}
                </select>
              )}
            </>
          ) : (
            <>
              <label
                htmlFor="new-saved-list-name"
                style={{
                  display: "block",
                  marginBottom: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#374151",
                }}
              >
                New list name
              </label>

              <input
                id="new-saved-list-name"
                type="text"
                value={newListName}
                onChange={(event) =>
                  setNewListName(event.target.value)
                }
                maxLength={150}
                placeholder="e.g. Marketing Managers"
                disabled={saving}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && canSubmit) {
                    handleSubmit();
                  }
                }}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: 12,
                  border: "1px solid #d1d5db",
                  borderRadius: 9,
                  fontSize: 14,
                  color: "#111827",
                }}
              />
            </>
          )}
        </div>

        {error && (
          <p
            role="alert"
            style={{
              margin: "14px 0 0",
              color: "#dc2626",
              fontSize: 13,
            }}
          >
            {error}
          </p>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 26,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            style={{
              padding: "11px 16px",
              border: "1px solid #d1d5db",
              borderRadius: 9,
              background: "#fff",
              color: "#374151",
              fontWeight: 600,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "11px 17px",
              border: 0,
              borderRadius: 9,
              background: canSubmit ? "#ff5b4d" : "#fca5a5",
              color: "#fff",
              fontWeight: 600,
              cursor: canSubmit ? "pointer" : "not-allowed",
            }}
          >
            {saving ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                {mode === "new" ? (
                  <FolderPlus size={16} />
                ) : (
                  <Bookmark size={16} />
                )}
                Save items
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
