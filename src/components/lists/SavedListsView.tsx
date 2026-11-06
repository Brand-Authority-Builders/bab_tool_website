
"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Trash2,
  X,
  ArrowLeft,
  Folder,
  Users,
  UserRound,
  Building2,
  RefreshCw,
  LoaderCircle,
  Search,
  ExternalLink,
  MapPin,
  BriefcaseBusiness,
  Check,
} from "lucide-react";

// ==========================================
// TYPES
// ==========================================

export interface SavedListItem {
  id: string;
  name: string;
  profile_count?: number;
  created_at?: string;
}

interface SavedRecord {
  id?: string;
  record_type?: "person" | "company";
  record_identifier?: string;
  display_name?: string;
  linkedin_company_id?: number | string;
  company_domain?: string;
  industry?: string;
  country?: string;
  employee_count?: number;
  revenue?: number;
  linkedin_url?: string;
  full_name?: string;
  profile_data?: Record<string, any> | string;
  [key: string]: any;
}

interface SavedListsViewProps {
  lists: SavedListItem[];
  loading: boolean;
  error: string;
  backendUrl: string;
  workspaceId: string;
  onRefresh: () => void;
}

// ==========================================
// HELPERS
// ==========================================

function getProfileData(record: SavedRecord): Record<string, any> {
  if (
    record.profile_data &&
    typeof record.profile_data === "object" &&
    !Array.isArray(record.profile_data)
  ) {
    return record.profile_data;
  }

  if (typeof record.profile_data === "string") {
    try {
      const parsed = JSON.parse(record.profile_data);

      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};
    } catch {
      return {};
    }
  }

  return {};
}

function getExternalUrl(value?: string | number | null) {
  if (value === null || value === undefined) return "";

  const cleaned = String(value).trim();

  if (!cleaned) return "";

  if (/^https?:\/\//i.test(cleaned)) return cleaned;

  return `https://${cleaned}`;
}

function getDisplayValue(value: any): string {
  if (value === null || value === undefined) return "";

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(getDisplayValue).filter(Boolean).join(", ");
  }

  if (typeof value === "object") {
    return (
      value.name ||
      value.city ||
      value.location ||
      value.country ||
      value.display_name ||
      ""
    );
  }

  return "";
}

function formatDate(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString();
}

function isCompanyRecord(record: SavedRecord) {
  if (record.record_type) {
    return record.record_type === "company";
  }

  const profile = getProfileData(record);

  return Boolean(
    profile.industry ||
      profile.domain ||
      profile.email_domain ||
      profile.overview ||
      profile.employees !== undefined ||
      profile.funding ||
      profile.logo_url ||
      profile.website
  );
}

// ==========================================
// IMAGE HELPER
// ==========================================

function getImageUrl(
  record: SavedRecord,
  profile: Record<string, any>,
  type: "person" | "company"
) {
  const fields =
    type === "person"
      ? [
          "profile_picture_url",
          "profile_picture",
          "profile_image_url",
          "profile_image",
          "photo_url",
          "photo",
          "avatar_url",
          "image_url",
          "picture_url",
          "picture",
          "image",
          "avatar",
          "linkedin_profile_picture",
          "profile_pic",
          "pictureUrl",
        ]
      : [
          "logo_url",
          "logo",
          "logoUrl",
          "company_logo",
          "company_logo_url",
          "image_url",
          "image",
          "avatar_url",
          "company_image",
        ];

  const sources = [profile, record];

  for (const source of sources) {
    for (const field of fields) {
      const value = source[field];

      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }

      if (value && typeof value === "object") {
        const url = value.url || value.src || value.original;

        if (typeof url === "string" && url.trim()) {
          return url.trim();
        }
      }
    }
  }

  return "";
}

function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (!words.length) return "?";

  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// ==========================================
// AVATAR COMPONENT
// ==========================================

function SavedRecordAvatar({
  src,
  name,
  type,
}: {
  src: string;
  name: string;
  type: "person" | "company";
}) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [src]);

  return (
    <div className={`saved-avatar saved-avatar-${type}`}>
      {src && !imageFailed ? (
        <img
          src={src}
          alt={`${name} ${type === "person" ? "profile" : "logo"}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </div>
  );
}

// ==========================================
// COMPONENT
// ==========================================

export default function SavedListsView({
  lists,
  loading,
  error,
  backendUrl,
  workspaceId,
  onRefresh,
}: SavedListsViewProps) {
  const [selectedList, setSelectedList] =
    useState<SavedListItem | null>(null);

  const [profiles, setProfiles] = useState<SavedRecord[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [deletingListId, setDeletingListId] = useState<string | null>(null);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(
    null
  );
  const [deletingSelected, setDeletingSelected] = useState(false);

  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [deleteError, setDeleteError] = useState("");

  // ==========================================
  // SELECTED RECORD HELPERS
  // ==========================================

  const selectableRecordIds = profiles
    .map((record) => record.id)
    .filter((id): id is string => Boolean(id));

  const allRecordsSelected =
    selectableRecordIds.length > 0 &&
    selectableRecordIds.every((id) => selectedRecordIds.includes(id));

  const selectedCount = selectedRecordIds.length;

  function toggleRecordSelection(id: string) {
    setSelectedRecordIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id]
    );
  }

  function toggleSelectAll() {
    if (allRecordsSelected) {
      setSelectedRecordIds([]);
    } else {
      setSelectedRecordIds(selectableRecordIds);
    }
  }

  // ==========================================
  // RESET WHEN WORKSPACE CHANGES
  // ==========================================

  useEffect(() => {
    setSelectedList(null);
    setProfiles([]);
    setProfileError("");
    setDeleteError("");
    setSelectedRecordIds([]);
  }, [workspaceId]);

  // ==========================================
  // OPEN LIST
  // ==========================================

  async function openList(list: SavedListItem) {
    setSelectedList(list);
    setProfiles([]);
    setSelectedRecordIds([]);
    setProfileError("");
    setDeleteError("");
    setLoadingProfiles(true);

    try {
      const supabase = createClient();

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) {
        throw new Error(sessionError.message);
      }

      if (!session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const response = await fetch(
        `${backendUrl}/api/lists/${encodeURIComponent(list.id)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-Workspace-Id": workspaceId,
            Authorization: `Bearer ${session.access_token}`,
          },
          cache: "no-store",
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Unable to load this list.");
      }

      const details = result.data ?? result;

      const savedRecords =
        details.items ??
        details.profiles ??
        details.list?.items ??
        details.list?.profiles ??
        result.items ??
        result.profiles ??
        [];

      if (!Array.isArray(savedRecords)) {
        throw new Error(
          "The list response contains an invalid records format."
        );
      }

      setProfiles(savedRecords);
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : "Unable to load saved records."
      );
    } finally {
      setLoadingProfiles(false);
    }
  }

  // ==========================================
  // DELETE API HELPER
  // ==========================================

  async function deleteRequest(url: string) {
    const supabase = createClient();

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw new Error(sessionError.message);
    }

    if (!session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-Workspace-Id": workspaceId,
        Authorization: `Bearer ${session.access_token}`,
      },
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === false) {
      throw new Error(result.message || "Unable to delete. Please try again.");
    }

    return result;
  }

  // ==========================================
  // DELETE ENTIRE LIST
  // ==========================================

  async function handleDeleteList(
    event: MouseEvent<HTMLButtonElement>,
    list: SavedListItem
  ) {
    event.stopPropagation();

    const confirmed = window.confirm(
      `Are you sure you want to delete "${list.name}"?\n\nThis will permanently delete the list and all its saved records.`
    );

    if (!confirmed) return;

    setDeletingListId(list.id);
    setDeleteError("");

    try {
      await deleteRequest(
        `${backendUrl}/api/lists/${encodeURIComponent(list.id)}`
      );

      if (selectedList?.id === list.id) {
        setSelectedList(null);
        setProfiles([]);
        setSelectedRecordIds([]);
      }

      onRefresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete this list."
      );
    } finally {
      setDeletingListId(null);
    }
  }

  // ==========================================
  // DELETE RECORDS
  // ==========================================

  async function deleteRecordsById(ids: string[]) {
    if (!selectedList || ids.length === 0) return;

    const listId = selectedList.id;

    const results = await Promise.allSettled(
      ids.map((id) =>
        deleteRequest(
          `${backendUrl}/api/lists/${encodeURIComponent(
            listId
          )}/profiles/${encodeURIComponent(id)}`
        )
      )
    );

    const successfulIds = ids.filter(
      (_, index) => results[index].status === "fulfilled"
    );

    const failedCount = ids.length - successfulIds.length;

    if (successfulIds.length > 0) {
      setProfiles((current) =>
        current.filter(
          (record) => !record.id || !successfulIds.includes(record.id)
        )
      );

      setSelectedRecordIds((current) =>
        current.filter((id) => !successfulIds.includes(id))
      );

      setSelectedList((current) =>
        current
          ? {
              ...current,
              profile_count: Math.max(
                0,
                (current.profile_count ?? profiles.length) -
                  successfulIds.length
              ),
            }
          : null
      );

      onRefresh();
    }

    if (failedCount > 0) {
      setDeleteError(
        `${successfulIds.length} record(s) deleted. ${failedCount} record(s) could not be deleted. Please try again.`
      );
    } else {
      setDeleteError("");
    }

    return {
      successfulCount: successfulIds.length,
      failedCount,
    };
  }

  // ==========================================
  // DELETE INDIVIDUAL RECORD
  // ==========================================

  async function handleDeleteRecord(record: SavedRecord) {
    if (!selectedList || !record.id) {
      setDeleteError("Unable to identify this saved record.");
      return;
    }

    const name =
      record.display_name || record.full_name || "this record";

    const confirmed = window.confirm(
      `Remove "${name}" from this list?`
    );

    if (!confirmed) return;

    setDeletingRecordId(record.id);
    setDeleteError("");

    try {
      await deleteRecordsById([record.id]);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to remove this record."
      );
    } finally {
      setDeletingRecordId(null);
    }
  }

  // ==========================================
  // DELETE SELECTED RECORDS
  // ==========================================

  async function handleDeleteSelected() {
    if (!selectedList || selectedRecordIds.length === 0) return;

    const count = selectedRecordIds.length;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${count} selected record(s) from "${selectedList.name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) return;

    setDeletingSelected(true);
    setDeleteError("");

    try {
      await deleteRecordsById(selectedRecordIds);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to delete the selected records."
      );
    } finally {
      setDeletingSelected(false);
    }
  }

  // ==========================================
  // SAVED LIST DETAILS
  // ==========================================

  if (selectedList) {
    return (
      <section className="saved-lists-page">
        <div className="saved-lists-heading">
          <button
            type="button"
            className="saved-lists-back"
            onClick={() => {
              setSelectedList(null);
              setProfiles([]);
              setProfileError("");
              setDeleteError("");
              setSelectedRecordIds([]);
            }}
          >
            <ArrowLeft size={18} />
            Back to Lists
          </button>

          <div className="saved-list-detail-heading">
            <div>
              <h1>{selectedList.name}</h1>
              <p>
                {profiles.length} saved record
                {profiles.length === 1 ? "" : "s"}
              </p>
            </div>

            <button
              type="button"
              className="saved-lists-refresh"
              onClick={() => openList(selectedList)}
              disabled={loadingProfiles || deletingSelected}
              title="Refresh saved records"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>

        {deleteError && (
          <div className="saved-lists-error" role="alert">
            <span>{deleteError}</span>
            <button
              type="button"
              onClick={() => setDeleteError("")}
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {loadingProfiles ? (
          <div className="saved-lists-state">
            <LoaderCircle className="saved-lists-spinner" size={26} />
            <p>Loading saved records...</p>
          </div>
        ) : profileError ? (
          <div className="saved-lists-error" role="alert">
            {profileError}
          </div>
        ) : profiles.length === 0 ? (
          <div className="saved-lists-empty">
            <Folder size={36} />
            <h3>This list is empty</h3>
            <p>
              Save people or companies from Search to add them to this list.
            </p>
          </div>
        ) : (
          <>
            {/* BULK ACTION TOOLBAR */}

            <div className="saved-selection-toolbar">
              <label className="saved-select-all">
                <input
                  type="checkbox"
                  checked={allRecordsSelected}
                  onChange={toggleSelectAll}
                  disabled={
                    selectableRecordIds.length === 0 || deletingSelected
                  }
                />

                <span className="saved-custom-checkbox">
                  {allRecordsSelected && <Check size={13} />}
                </span>

                <span>
                  {allRecordsSelected ? "Deselect all" : "Select all"}
                </span>
              </label>

              <div className="saved-selection-actions">
                <span className="saved-selection-count">
                  {selectedCount} selected
                </span>

                <button
                  type="button"
                  className="saved-bulk-delete"
                  onClick={handleDeleteSelected}
                  disabled={selectedCount === 0 || deletingSelected}
                >
                  {deletingSelected ? (
                    <LoaderCircle
                      size={16}
                      className="saved-lists-spinner"
                    />
                  ) : (
                    <Trash2 size={16} />
                  )}

                  {deletingSelected
                    ? "Deleting..."
                    : `Delete selected${selectedCount ? ` (${selectedCount})` : ""}`}
                </button>
              </div>
            </div>

            {/* PROFILE CARDS */}

            <div className="saved-profiles-list">
              {profiles.map((savedRecord, index) => {
                const profile = getProfileData(savedRecord);
                const isCompany = isCompanyRecord(savedRecord);
                const recordId = savedRecord.id || "";
                const isSelected = selectedRecordIds.includes(recordId);
                const isDeleting = deletingRecordId === recordId;

                // ==========================================
                // COMPANY RECORD
                // ==========================================

                if (isCompany) {
                  const name =
                    savedRecord.display_name ||
                    profile.name ||
                    profile.company_name ||
                    "Unknown company";

                  const location = getDisplayValue(
                    profile.headquarter ||
                      profile.location ||
                      profile.country ||
                      savedRecord.country
                  );

                  const website =
                    profile.website ||
                    profile.domain ||
                    profile.email_domain ||
                    savedRecord.company_domain ||
                    profile.url ||
                    profile.linkedin_url;

                  const employeeCount =
                    profile.employees ??
                    profile.employee_count ??
                    profile.size ??
                    savedRecord.employee_count;

                  const industry =
                    profile.industry || savedRecord.industry || "";

                  const overview =
                    profile.overview || profile.description || "";

                  const companyLogo = getImageUrl(
                    savedRecord,
                    profile,
                    "company"
                  );

                  const companyLinkedIn =
                    profile.linkedin_url ||
                    profile.url ||
                    (savedRecord.record_identifier?.startsWith("http")
                      ? savedRecord.record_identifier
                      : "");

                  const companyWebsite = website || companyLinkedIn;

                  return (
                    <article
                      className={`saved-profile-card saved-company-card ${
                        isSelected ? "saved-profile-card-selected" : ""
                      }`}
                      key={
                        savedRecord.id ||
                        savedRecord.record_identifier ||
                        index
                      }
                    >
                      <label
                        className="saved-record-select"
                        title={`Select ${name}`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            recordId && toggleRecordSelection(recordId)
                          }
                          disabled={
                            !recordId || deletingSelected || isDeleting
                          }
                        />
                        <span className="saved-custom-checkbox">
                          {isSelected && <Check size={13} />}
                        </span>
                      </label>

                      <button
                        type="button"
                        className="saved-record-delete"
                        onClick={() => handleDeleteRecord(savedRecord)}
                        disabled={
                          !recordId || deletingSelected || isDeleting
                        }
                        aria-label={`Remove ${name} from this list`}
                        title="Remove from list"
                      >
                        {isDeleting ? (
                          <LoaderCircle
                            size={17}
                            className="saved-lists-spinner"
                          />
                        ) : (
                          <X size={17} />
                        )}
                      </button>

                      <SavedRecordAvatar
                        src={companyLogo}
                        name={name}
                        type="company"
                      />

                      <div className="saved-profile-info">
                        <div className="saved-record-title">
                          <h3>{name}</h3>

                          <span className="saved-record-type">
                            <Building2 size={12} />
                            Company
                          </span>
                        </div>

                        {industry && <p>{industry}</p>}

                        <div className="saved-profile-meta">
                          {employeeCount !== undefined &&
                            employeeCount !== null && (
                              <span>
                                {Number(employeeCount).toLocaleString(
                                  "en-US"
                                )}{" "}
                                employees
                              </span>
                            )}

                          {employeeCount !== undefined &&
                            employeeCount !== null &&
                            location && <span>·</span>}

                          {location && (
                            <span className="saved-record-location">
                              <MapPin size={13} />
                              {location}
                            </span>
                          )}
                        </div>

                        {overview && (
                          <p className="saved-record-overview">
                            {overview}
                          </p>
                        )}

                        {companyWebsite && (
                          <a
                            href={getExternalUrl(companyWebsite)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {companyLinkedIn &&
                            companyWebsite === companyLinkedIn
                              ? "View LinkedIn company"
                              : "Visit company"}
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                }

                // ==========================================
                // PERSON RECORD
                // ==========================================

                const name =
                  savedRecord.display_name ||
                  savedRecord.full_name ||
                  profile.full_name ||
                  "Unknown profile";

                const title =
                  profile.title ||
                  profile.headline ||
                  profile.job_title ||
                  "";

                const company =
                  typeof profile.company === "string"
                    ? profile.company
                    : profile.company?.name || "";

                const location = getDisplayValue(
                  profile.location || profile.country
                );

                const linkedinUrl =
                  savedRecord.record_identifier ||
                  savedRecord.linkedin_url ||
                  profile.linkedin_url ||
                  (profile.li_vanity
                    ? `https://www.linkedin.com/in/${profile.li_vanity}`
                    : "");

                const profilePicture = getImageUrl(
                  savedRecord,
                  profile,
                  "person"
                );

                return (
                  <article
                    className={`saved-profile-card ${
                      isSelected ? "saved-profile-card-selected" : ""
                    }`}
                    key={
                      savedRecord.id ||
                      savedRecord.record_identifier ||
                      linkedinUrl ||
                      index
                    }
                  >
                    <label
                      className="saved-record-select"
                      title={`Select ${name}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() =>
                          recordId && toggleRecordSelection(recordId)
                        }
                        disabled={
                          !recordId || deletingSelected || isDeleting
                        }
                      />
                      <span className="saved-custom-checkbox">
                        {isSelected && <Check size={13} />}
                      </span>
                    </label>

                    <button
                      type="button"
                      className="saved-record-delete"
                      onClick={() => handleDeleteRecord(savedRecord)}
                      disabled={
                        !recordId || deletingSelected || isDeleting
                      }
                      aria-label={`Remove ${name} from this list`}
                      title="Remove from list"
                    >
                      {isDeleting ? (
                        <LoaderCircle
                          size={17}
                          className="saved-lists-spinner"
                        />
                      ) : (
                        <X size={17} />
                      )}
                    </button>

                    <SavedRecordAvatar
                      src={profilePicture}
                      name={name}
                      type="person"
                    />

                    <div className="saved-profile-info">
                      <div className="saved-record-title">
                        <h3>{name}</h3>

                        <span className="saved-record-type">
                          <UserRound size={12} />
                          Person
                        </span>
                      </div>

                      {title && <p>{title}</p>}

                      <div className="saved-profile-meta">
                        {company && (
                          <span className="saved-record-company">
                            <BriefcaseBusiness size={13} />
                            {company}
                          </span>
                        )}

                        {company && location && <span>·</span>}

                        {location && (
                          <span className="saved-record-location">
                            <MapPin size={13} />
                            {location}
                          </span>
                        )}
                      </div>

                      {linkedinUrl && (
                        <a
                          href={getExternalUrl(linkedinUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          View LinkedIn profile
                          <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    );
  }

  // ==========================================
  // ALL SAVED LISTS
  // ==========================================

  return (
    <section className="saved-lists-page">
      <div className="saved-lists-heading">
        <div>
          <h1>My Lists</h1>
          <p>View and manage your saved people and companies.</p>
        </div>

        <button
          type="button"
          className="saved-lists-refresh"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {deleteError && (
        <div className="saved-lists-error" role="alert">
          <span>{deleteError}</span>
          <button
            type="button"
            onClick={() => setDeleteError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="saved-lists-state">
          <LoaderCircle className="saved-lists-spinner" size={26} />
          <p>Loading your lists...</p>
        </div>
      ) : error ? (
        <div className="saved-lists-error" role="alert">
          {error}
          <button type="button" onClick={onRefresh}>
            Try again
          </button>
        </div>
      ) : lists.length === 0 ? (
        <div className="saved-lists-empty">
          <Folder size={36} />
          <h3>You haven't created any lists yet</h3>
          <p>
            Search for people or companies, select records, and use Save to
            create your first list.
          </p>
        </div>
      ) : (
        <div className="saved-lists-grid">
          {lists.map((list) => (
            <article className="saved-list-card" key={list.id}>
              <button
                type="button"
                className="saved-list-card-main"
                onClick={() => openList(list)}
                disabled={Boolean(deletingListId)}
              >
                <div className="saved-list-card-icon">
                  <Folder size={23} />
                </div>

                <div className="saved-list-card-content">
                  <h3>{list.name}</h3>

                  <p>
                    <Users size={15} />
                    {list.profile_count ?? 0} saved records
                  </p>

                  {list.created_at && (
                    <span>Created {formatDate(list.created_at)}</span>
                  )}
                </div>

                <Search size={17} className="saved-list-open-icon" />
              </button>

              <button
                type="button"
                className="saved-list-delete"
                onClick={(event) => handleDeleteList(event, list)}
                disabled={Boolean(deletingListId)}
                aria-label={`Delete ${list.name}`}
                title="Delete list"
              >
                {deletingListId === list.id ? (
                  <LoaderCircle
                    size={18}
                    className="saved-lists-spinner"
                  />
                ) : (
                  <Trash2 size={18} />
                )}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
