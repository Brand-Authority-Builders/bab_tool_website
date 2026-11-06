
"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  GraduationCap,
  Mail,
  Phone,
  MapPin,
  ChevronDown,
  ChevronRight,
  Check,
  Users,
  ExternalLink,
  LoaderCircle,
} from "lucide-react";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export interface ContactOutExperience {
  title?: string;
  summary?: string;
  locality?: string;
  company_name?: string;
  start_date_year?: number | string | null;
  start_date_month?: number | string | null;
  end_date_year?: number | string | null;
  end_date_month?: number | string | null;
  is_current?: boolean;
  linkedin_url?: string;
  domain?: string;
  logo_url?: string;
}

export interface ContactOutEducation {
  field_of_study?: string;
  description?: string;
  start_date_year?: number | string | null;
  end_date_year?: number | string | null;
  degree?: string;
  school_name?: string;
  url?: string;
}

export interface ContactOutProfile {
  // Saleshandy fields
  id?: number;
  full_name?: string;
  picture_url?: string;
  job_title?: string;
  company_name?: string;
  company_logo_url?: string | null;
  company_website?: string;
  department?: string;
  linkedin_url?: string;
  total_experience?: number;
  decision_maker?: boolean;
  company_is_b2b?: boolean | null;
  isRevealed?: boolean;
  revealType?: string | null;

  location?:
    | string
    | {
        country?: string;
        state?: string;
        city?: string;
      };

  // Legacy ContactOut fields
  li_vanity?: string;
  title?: string;
  headline?: string;

  company?: {
    name?: string;
    url?: string;
    domain?: string;
    logo_url?: string;
  };

  country?: string;
  experience?: (string | ContactOutExperience)[];
  education?: (string | ContactOutEducation)[];
  skills?: string[];
  summary?: string;

  followers?: number;
  profile_picture_url?: string;

  job_function?: string;
  seniority?: string;
  work_status?: string;

  contact_availability?: {
    personal_email?: boolean;
    work_email?: boolean;
    phone?: boolean;
  };

  contact_info?: {
    emails?: string[];
    personal_emails?: string[];
    work_emails?: string[];
    work_email_status?: Record<string, string>;
    phones?: string[];
  };
}

export interface PeopleSearchResponse {
  success?: boolean;
  status_code?: number;
  message?: string;

  payload?: {
    status?: string;
    display_limit?: number;
    total_results?: number;
    page?: number;
    per_page?: number;
    total_pages?: number;
    has_next_page?: boolean;
    has_previous_page?: boolean;
    people?: ContactOutProfile[];
  };

  data?: {
    message?: string;
    payload?: PeopleSearchResponse["payload"];
  };

  metadata?: {
    page?: number;
    page_size?: number;
    total_results?: number;
  };

  profiles?:
    | Record<string, ContactOutProfile>
    | ContactOutProfile[];
}

export interface SelectedPeopleProfile {
  record_identifier: string;
  linkedin_url?: string;
  profile: ContactOutProfile;
}

interface PeopleResultsProps {
  data: PeopleSearchResponse | null;
  loading?: boolean;
  onPageChange?: (page: number) => void;
  onRevealContact?: (
    linkedinUrl: string,
    type: "email" | "phone"
  ) => void;
  onSaveSelected?: (
    profiles: SelectedPeopleProfile[]
  ) => void;
  onExportSelected?: (linkedinUrls: string[]) => void;
  selectionResetKey?: number;
}

interface NormalizedProfile {
  linkedinUrl: string;
  profile: ContactOutProfile;
  selectionKey: string;
}

// --------------------------------------------------
// LINKEDIN ICON
// --------------------------------------------------

function LinkedInIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.268 2.37 4.268 5.455v6.286ZM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124ZM7.119 20.452H3.554V9h3.565v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
    </svg>
  );
}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getInitials(name?: string) {
  if (!name) return "?";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatExperienceDate(
  year?: number | string | null,
  month?: number | string | null
) {
  if (!year) return "";

  if (!month) return String(year);

  const date = new Date(Number(year), Number(month) - 1);

  return date.toLocaleString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function getExperienceDate(item: ContactOutExperience) {
  const start = formatExperienceDate(
    item.start_date_year,
    item.start_date_month
  );

  const end = item.is_current
    ? "Present"
    : formatExperienceDate(
        item.end_date_year,
        item.end_date_month
      );

  if (!start && !end) return "";

  return `${start}${start && end ? " - " : ""}${end}`;
}

function getProfileLinkedInUrl(profile: ContactOutProfile): string {
  if (profile.linkedin_url) {
    return profile.linkedin_url;
  }

  if (profile.li_vanity) {
    return `https://www.linkedin.com/in/${profile.li_vanity}`;
  }

  return "";
}

function getProfileTitle(profile: ContactOutProfile): string {
  return profile.job_title || profile.title || "";
}

function getProfilePicture(profile: ContactOutProfile): string {
  return profile.picture_url || profile.profile_picture_url || "";
}

function getProfileCompany(profile: ContactOutProfile): string {
  return profile.company_name || profile.company?.name || "";
}

function getProfileLocation(profile: ContactOutProfile): string {
  if (typeof profile.location === "string") {
    return profile.location;
  }

  if (profile.location && typeof profile.location === "object") {
    return [
      profile.location.city,
      profile.location.state,
      profile.location.country,
    ]
      .filter(Boolean)
      .join(", ");
  }

  return profile.country || "";
}

/**
 * Supports:
 * 1. Direct Saleshandy response
 * 2. Backend wrapped Saleshandy response
 * 3. Legacy ContactOut response
 */
function getProfiles(
  response: PeopleSearchResponse | null
): NormalizedProfile[] {
  if (!response) return [];

  const saleshandyPayload =
    response.payload || response.data?.payload;

  let entries: {
    linkedinUrl: string;
    profile: ContactOutProfile;
  }[] = [];

  if (Array.isArray(saleshandyPayload?.people)) {
    entries = saleshandyPayload.people.map((profile) => ({
      linkedinUrl: getProfileLinkedInUrl(profile),
      profile,
    }));
  } else if (Array.isArray(response.profiles)) {
    entries = response.profiles.map((profile) => ({
      linkedinUrl: getProfileLinkedInUrl(profile),
      profile,
    }));
  } else if (response.profiles) {
    entries = Object.entries(response.profiles).map(
      ([linkedinUrl, profile]) => ({
        linkedinUrl:
          linkedinUrl || getProfileLinkedInUrl(profile),
        profile,
      })
    );
  }

  return entries.map((item, index) => ({
    ...item,
    selectionKey: `${
      item.profile.id ??
      item.linkedinUrl ??
      item.profile.full_name ??
      "profile"
    }-${index}`,
  }));
}

// --------------------------------------------------
// PROFILE CARD
// --------------------------------------------------

function ProfileCard({
  linkedinUrl,
  profile,
  selected,
  onSelect,
  selectionKey,
  onRevealContact,
}: {
  linkedinUrl: string;
  profile: ContactOutProfile;
  selected: boolean;
  onSelect: (selectionKey: string) => void;
  selectionKey: string;
  onRevealContact?: (
    url: string,
    type: "email" | "phone"
  ) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const experience = profile.experience ?? [];
  const education = profile.education ?? [];

  const profileTitle = getProfileTitle(profile);
  const profilePicture = getProfilePicture(profile);
  const profileLocation = getProfileLocation(profile);
  const profileCompany = getProfileCompany(profile);

  const emails = Array.from(
    new Set([
      ...(profile.contact_info?.emails ?? []),
      ...(profile.contact_info?.personal_emails ?? []),
      ...(profile.contact_info?.work_emails ?? []),
    ])
  );

  const phones = profile.contact_info?.phones ?? [];

  const hasEmail = Boolean(
    profile.contact_availability?.personal_email ||
      profile.contact_availability?.work_email ||
      emails.length > 0
  );

  const hasPhone = Boolean(
    profile.contact_availability?.phone ||
      phones.length > 0
  );

  const visibleExperience = expanded
    ? experience
    : experience.slice(0, 1);

  const visibleEducation = expanded
    ? education
    : education.slice(0, 1);

  // Explicit booleans prevent React from rendering numeric 0.
  const hasSkills = (profile.skills?.length ?? 0) > 0;

  const hasMoreDetails = Boolean(
    experience.length > 1 ||
      education.length > 1 ||
      profile.summary ||
      profile.headline ||
      hasSkills
  );

  return (
    <article
      className={`people-result-card ${
        selected ? "selected" : ""
      }`}
    >
      <div className="people-result-main">
        <div className="people-result-identity">
          <label className="people-result-checkbox">
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onSelect(selectionKey)}
              aria-label={`Select ${profile.full_name || "profile"}`}
            />
            <span />
          </label>

          <div className="people-result-avatar">
            {profilePicture ? (
              <img
                src={profilePicture}
                alt={profile.full_name || "Profile"}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <span>{getInitials(profile.full_name)}</span>
            )}
          </div>

          <div className="people-result-person">
            <div className="people-result-name-row">
              <h3>
                {profile.full_name || "Unknown profile"}
              </h3>

              {linkedinUrl && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="people-social-link"
                  title="View LinkedIn profile"
                  aria-label="View LinkedIn profile"
                >
                  <LinkedInIcon size={16} />
                  <ExternalLink size={11} />
                </a>
              )}
            </div>

            {profileTitle && (
              <p className="people-result-title">
                {profileTitle}
              </p>
            )}

            {(profileCompany || profile.department) && (
              <div className="people-result-company">
                {profile.company_logo_url && (
                  <img
                    src={profile.company_logo_url}
                    alt={profileCompany || "Company"}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                )}

                <span>
                  {profileCompany}
                  {profileCompany && profile.department && " · "}
                  {profile.department}
                </span>
              </div>
            )}

            {profileLocation && (
              <div className="people-result-location">
                <MapPin size={13} />
                <span>{profileLocation}</span>
              </div>
            )}
          </div>
        </div>

        <div className="people-result-details">
          {experience.length > 0 && (
            <div className="people-detail-row">
              <BriefcaseBusiness size={15} />

              <div className="people-detail-content">
                {visibleExperience.map((item, index) => {
                  if (typeof item === "string") {
                    return <p key={index}>{item}</p>;
                  }

                  return (
                    <div
                      className="people-experience-item"
                      key={index}
                    >
                      <p>
                        {item.title || "Position"}

                        {item.company_name && (
                          <>
                            {" "}at{" "}
                            <strong>{item.company_name}</strong>
                          </>
                        )}

                        {getExperienceDate(item) && (
                          <> · {getExperienceDate(item)}</>
                        )}
                      </p>

                      {item.locality && (
                        <small>{item.locality}</small>
                      )}

                      {expanded && item.summary && (
                        <small>{item.summary}</small>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {education.length > 0 && (
            <div className="people-detail-row">
              <GraduationCap size={16} />

              <div className="people-detail-content">
                {visibleEducation.map((item, index) => {
                  if (typeof item === "string") {
                    return <p key={index}>{item}</p>;
                  }

                  return (
                    <div
                      className="people-experience-item"
                      key={index}
                    >
                      <p>
                        {item.degree || ""}

                        {item.field_of_study
                          ? ` - ${item.field_of_study}`
                          : ""}

                        {item.school_name && (
                          <>
                            {" "}at{" "}
                            <strong>{item.school_name}</strong>
                          </>
                        )}
                      </p>

                      {item.start_date_year && (
                        <small>
                          {item.start_date_year}
                          {item.end_date_year
                            ? ` - ${item.end_date_year}`
                            : ""}
                        </small>
                      )}

                      {expanded && item.description && (
                        <small>{item.description}</small>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(profile.total_experience !== undefined ||
            profile.decision_maker !== undefined ||
            profile.company_is_b2b !== undefined) && (
            <div className="people-extra-detail">
              {profile.total_experience !== undefined && (
                <span>
                  Total experience: {profile.total_experience}
                </span>
              )}

              {profile.decision_maker !== undefined && (
                <span>
                  {profile.decision_maker
                    ? "Decision Maker"
                    : "Not a Decision Maker"}
                </span>
              )}

              {profile.company_is_b2b !== undefined &&
                profile.company_is_b2b !== null && (
                  <span>
                    {profile.company_is_b2b
                      ? "B2B Company"
                      : "Non-B2B Company"}
                  </span>
                )}
            </div>
          )}

          {expanded && (
            <>
              {profile.headline && (
                <div className="people-extra-detail">
                  <strong>Headline:</strong>
                  <p>{profile.headline}</p>
                </div>
              )}

              {profile.summary && (
                <div className="people-extra-detail">
                  <strong>About:</strong>
                  <p>{profile.summary}</p>
                </div>
              )}

              {hasSkills && (
                <div className="people-extra-detail">
                  <strong>Skills:</strong>

                  <div className="people-skills">
                    {profile.skills!.map((skill, index) => (
                      <span key={`${skill}-${index}`}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(profile.job_function || profile.seniority) && (
                <div className="people-extra-detail">
                  {profile.job_function && (
                    <span>{profile.job_function}</span>
                  )}

                  {profile.seniority && (
                    <span>{profile.seniority}</span>
                  )}
                </div>
              )}
            </>
          )}

          {hasMoreDetails && (
            <button
              type="button"
              className="people-more-button"
              onClick={() => setExpanded((previous) => !previous)}
              aria-expanded={expanded}
            >
              {expanded ? "Show less" : "Show more"}

              <ChevronDown
                size={14}
                className={expanded ? "rotated" : ""}
              />
            </button>
          )}
        </div>
      </div>

      <div className="people-result-contact">
        {hasEmail && (
          <div className="people-contact-item">
            <Mail size={15} />

            <div className="people-contact-value">
              {emails.length > 0 ? (
                <div>
                  {emails.slice(0, 2).map((email) => (
                    <p key={email}>{email}</p>
                  ))}
                </div>
              ) : (
                <span className="contact-available">
                  Email available
                </span>
              )}
            </div>

            {onRevealContact && (
              <button
                type="button"
                className="people-reveal-button"
                onClick={() =>
                  onRevealContact(linkedinUrl, "email")
                }
                disabled={!linkedinUrl}
              >
                View email
              </button>
            )}
          </div>
        )}

        {hasPhone && (
          <div className="people-contact-item">
            <Phone size={15} />

            <div className="people-contact-value">
              {phones.length > 0 ? (
                phones.map((phone) => (
                  <p key={phone}>{phone}</p>
                ))
              ) : (
                <span className="contact-available">
                  Phone available
                </span>
              )}
            </div>

            {onRevealContact && (
              <button
                type="button"
                className="people-reveal-button"
                onClick={() =>
                  onRevealContact(linkedinUrl, "phone")
                }
                disabled={!linkedinUrl}
              >
                View phone
              </button>
            )}
          </div>
        )}

        {!hasEmail && !hasPhone && (
          <span className="people-no-contact">
            No contact information available
          </span>
        )}
      </div>
    </article>
  );
}

// --------------------------------------------------
// MAIN RESULTS COMPONENT
// --------------------------------------------------

export default function PeopleResults({
  data,
  loading = false,
  onPageChange,
  onRevealContact,
  onSaveSelected,
  onExportSelected,
  selectionResetKey = 0,
}: PeopleResultsProps) {
  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);

  useEffect(() => {
    setSelectedProfiles([]);
  }, [selectionResetKey]);

  const profiles = useMemo(
    () => getProfiles(data),
    [data]
  );

  const responsePayload =
    data?.payload || data?.data?.payload;

  const currentPage =
    responsePayload?.page ??
    data?.metadata?.page ??
    1;

  const pageSize =
    responsePayload?.per_page ??
    data?.metadata?.page_size ??
    25;

  const totalResults =
    responsePayload?.total_results ??
    data?.metadata?.total_results ??
    profiles.length;

  const totalPages =
    responsePayload?.total_pages ??
    Math.max(1, Math.ceil(totalResults / pageSize));

  const selectableKeys = profiles.map(
    ({ selectionKey }) => selectionKey
  );

  const allSelected =
    selectableKeys.length > 0 &&
    selectableKeys.every((key) =>
      selectedProfiles.includes(key)
    );

  function toggleProfile(selectionKey: string) {
    setSelectedProfiles((previous) =>
      previous.includes(selectionKey)
        ? previous.filter((item) => item !== selectionKey)
        : [...previous, selectionKey]
    );
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedProfiles((previous) =>
        previous.filter(
          (key) => !selectableKeys.includes(key)
        )
      );
    } else {
      setSelectedProfiles((previous) => [
        ...new Set([...previous, ...selectableKeys]),
      ]);
    }
  }

  function handleSaveSelected() {
    const selectedProfileData: SelectedPeopleProfile[] = profiles
      .filter(({ selectionKey }) =>
        selectedProfiles.includes(selectionKey)
      )
      .map(({ linkedinUrl, profile }) => {
        const recordIdentifier =
          linkedinUrl ||
          (profile.id != null ? `saleshandy:${profile.id}` : "");

        return {
          record_identifier: recordIdentifier,
          linkedin_url: linkedinUrl || undefined,
          profile,
        };
      })
      .filter((item) => Boolean(item.record_identifier));

    console.log("Profiles ready to save:", selectedProfileData);

    if (selectedProfileData.length > 0) {
      onSaveSelected?.(selectedProfileData);
    } else {
      console.error("No valid profile identifiers found.");
    }
  }

  function handleExportSelected() {
    if (!onExportSelected) return;

    const selectedUrls = profiles
      .filter(
        ({ selectionKey, linkedinUrl }) =>
          selectedProfiles.includes(selectionKey) &&
          Boolean(linkedinUrl)
      )
      .map(({ linkedinUrl }) => linkedinUrl);

    if (selectedUrls.length > 0) {
      onExportSelected(selectedUrls);
    }
  }

  function changePage(page: number) {
    if (
      page < 1 ||
      page > totalPages ||
      page === currentPage
    ) {
      return;
    }

    setSelectedProfiles([]);
    onPageChange?.(page);
  }

  if (loading) {
    return (
      <section className="people-results">
        <div className="people-results-state">
          <LoaderCircle
            size={24}
            className="people-loading-spinner"
          />
          <p>Searching Saleshandy profiles...</p>
        </div>
      </section>
    );
  }

  if (!data || profiles.length === 0) {
    return (
      <section className="people-results">
        <div className="people-results-state">
          <Users size={38} />

          <h3>No profiles found</h3>

          <p>
            Try changing your search filters to find more people.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="people-results">
      {/* Fixed results header */}
      <div className="people-results-summary">
        <div className="people-results-heading">
          <div className="people-results-icon">
            <Users size={19} />
          </div>

          <div>
            <h2>People</h2>
            <p>Discover and manage your people search results</p>
          </div>
        </div>

        <div className="people-results-stats">
          <div className="people-total-count">
            <span className="people-total-number">
              {totalResults.toLocaleString("en-US")}
            </span>

            <span className="people-total-label">
              Profiles found
            </span>
          </div>

          <div className="people-selected-indicator">
            <span className="people-selected-dot" />
            {selectedProfiles.length} selected
          </div>
        </div>
      </div>

      {/* Fixed selection toolbar */}
      <div className="people-results-toolbar">
        <div className="people-results-selection">
          <label className="people-select-all">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={toggleSelectAll}
              aria-label="Select all profiles on this page"
            />

            <span className="people-select-all-checkbox">
              <Check size={12} />
            </span>

            <span>Select all</span>
            <ChevronDown size={14} />
          </label>

          <span className="people-selection-divider" />

          <span className="people-selected-count">
            {selectedProfiles.length} selected
          </span>
        </div>

        <div className="people-results-actions">
          {selectedProfiles.length > 0 && (
            <>
              {onSaveSelected && (
                <button
                  type="button"
                  className="people-save-button"
                  onClick={handleSaveSelected}
                >
                  <Check size={16} />
                  <span>Save to List</span>
                </button>
              )}

              {onExportSelected && (
                <button
                  type="button"
                  className="people-export-button"
                  onClick={handleExportSelected}
                >
                  Export
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Independently scrollable profile list */}
      <div className="people-results-list">
        {profiles.map(
          ({ linkedinUrl, profile, selectionKey }) => (
            <ProfileCard
              key={selectionKey}
              selectionKey={selectionKey}
              linkedinUrl={linkedinUrl}
              profile={profile}
              selected={selectedProfiles.includes(selectionKey)}
              onSelect={toggleProfile}
              onRevealContact={onRevealContact}
            />
          )
        )}
      </div>

      {/* Fixed pagination */}
      {totalPages > 1 && (
        <div className="people-results-pagination">
          <span>
            Page {currentPage} of {totalPages}
          </span>

          <div className="people-pagination-buttons">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => changePage(currentPage - 1)}
              aria-label="Previous page"
            >
              <ChevronRight
                className="pagination-previous"
                size={18}
              />
            </button>

            <span>{currentPage}</span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => changePage(currentPage + 1)}
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
