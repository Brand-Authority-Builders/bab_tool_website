
"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  BriefcaseBusiness,
  GraduationCap,
  MapPin,
  ChevronDown,
  ChevronRight,
  Check,
  BookmarkPlus,
  Users,
  ExternalLink,
  Mail,
  Phone,
} from "lucide-react";
import CopyContactButton from "@/components/common/CopyContactButton";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

// ==================================================
// TYPES
// ==================================================


export interface BlitzLocation {
  city?: string | null;
  state_code?: string | null;
  country_code?: string | null;
  continent?: string | null;
  postal_code?: string | null;
  street_address?: string | null;
}

export interface BlitzExperience {
  company_name?: string;
  job_title?: string;
  company_linkedin_url?: string;
  company_linkedin_id?: string;
  company_domain?: string;
  job_description?: string;
  job_start_date?: string | null;
  job_end_date?: string | null;
  job_is_current?: boolean;
  job_duration_months?: number;
  job_contract_type?: string;
  job_work_arrangement?: string;
  job_location?: {
    city?: string | null;
    state_code?: string | null;
    country_code?: string | null;
  } | null;
}

export interface BlitzEducation {
  school_name?: string;
  degree?: string;
  start_date?: string | null;
  end_date?: string | null;
}

export interface ContactOutExperience extends BlitzExperience {
  // Legacy compatibility
  title?: string;
  summary?: string;
  locality?: string;
  start_date_year?: number | string | null;
  start_date_month?: number | string | null;
  end_date_year?: number | string | null;
  end_date_month?: number | string | null;
  is_current?: boolean;
  linkedin_url?: string;
  domain?: string;
  logo_url?: string;
}

export interface ContactOutEducation extends BlitzEducation {
  // Legacy compatibility
  field_of_study?: string;
  description?: string;
  start_date_year?: number | string | null;
  end_date_year?: number | string | null;
  url?: string;
}

export interface ContactOutProfile {
  id?: number | string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  nickname?: string | null;
  civility_title?: string | null;

  headline?: string | null;
  about_me?: string | null;

  linkedin_url?: string;
  profile_picture_url?: string | null;

  location?: BlitzLocation | string | null;
  

  experiences?: ContactOutExperience[];
  education?: ContactOutEducation[];
  skills?: string[];

  certifications?: {
    authority?: string;
    name?: string;
    url?: string;
  }[];

  // Legacy compatibility / contact enrichment
  picture_url?: string;
  job_title?: string;
  company_name?: string;
  company_logo_url?: string | null;
  company_website?: string;
  department?: string;
  total_experience?: number;
  decision_maker?: boolean;
  company_is_b2b?: boolean | null;
  isRevealed?: boolean;
  revealType?: string | null;
  li_vanity?: string;
  title?: string;

  company?: {
    name?: string;
    url?: string;
    domain?: string;
    logo_url?: string;
  };

  country?: string;
  experience?: (string | ContactOutExperience)[];
  summary?: string;
  followers?: number;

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
  total_results?: number;
  results?: ContactOutProfile[];
  results_length?: number;
  max_results?: number;
  cursor?: string | null;

  fair_usage?: {
    records_used?: number;
    records_remaining?: number;
    next_reset_at?: string;
    rate_limit?: {
      requests_per_second?: number;
      remaining_this_second?: number;
    };
    request_id?: string;
  };

  // Legacy response compatibility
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
    results?: ContactOutProfile[];
    total_results?: number;
    results_length?: number;
    max_results?: number;
    cursor?: string | null;
    fair_usage?: PeopleSearchResponse["fair_usage"];
  };

  metadata?: {
    page?: number;
    page_size?: number;
    total_results?: number;
  };

  profiles?: Record<string, ContactOutProfile> | ContactOutProfile[];
}

export interface SelectedPeopleProfile {
  selectionKey?: string;
  record_identifier: string;
  linkedin_url?: string;
  profile: ContactOutProfile;
}

export interface BulkCreditEligibility {
  canSaveEmail: boolean;
  canSavePhone: boolean;
  requestedCount: number;
}

interface ContactExtractionPendingResult {
  pending: true;
  enrichmentId: string;
  message?: string;
  status?: string;
}

// interface PeopleResultsProps {
//   data: PeopleSearchResponse | null;
//   loading?: boolean;
//   onPageChange: (cursor: string | null) => void;
//   onRevealContact?: (
//     linkedinUrl: string,
//     type: "email" | "phone",
//     enrichmentId?: string
//   ) =>
//     | Promise<string[] | ContactExtractionPendingResult | void>
//     | string[]
//     | ContactExtractionPendingResult
//     | void;
//   onSaveSelected?: (profiles: SelectedPeopleProfile[]) => void;
//   onExportSelected?: (linkedinUrls: string[]) => void;
//   selectionResetKey?: number;
// }

interface PeopleResultsProps {
  data: PeopleSearchResponse | null;
  loading?: boolean;
  onPageChange: (cursor: string | null) => void;

  // NEW: Fetch profiles using the requested result limit
  onFetchProfilesByLimit?: (
    maxResults: number
  ) => Promise<PeopleSearchResponse>;
  onValidateBulkSelection?: (requestedCount: number) => Promise<BulkCreditEligibility>;

  onRevealContact?: (
    linkedinUrl: string,
    type: "email" | "phone",
    enrichmentId?: string
  ) =>
    | Promise<string[] | ContactExtractionPendingResult | void>
    | string[]
    | ContactExtractionPendingResult
    | void;

  onSaveSelected?: (profiles: SelectedPeopleProfile[], eligibility?: BulkCreditEligibility) => void;
  onExportSelected?: (linkedinUrls: string[]) => void;
    selectionResetKey?: number;
  emailCredits: number | null;
  phoneCredits: number | null;
  selectedProfiles: SelectedPeopleProfile[];
  onSelectedProfilesChange: Dispatch<SetStateAction<SelectedPeopleProfile[]>>;
}

interface NormalizedProfile {
  linkedinUrl: string;
  profile: ContactOutProfile;
  selectionKey: string;
}


// ==================================================
// LINKEDIN ICON
// ==================================================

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

// ==================================================
// HELPERS
// ==================================================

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





function formatBlitzDate(value?: string | number | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function getExperienceDate(item: ContactOutExperience) {
  const start = formatBlitzDate(
    item.job_start_date || item.start_date_year
  );

  const end = item.job_is_current || item.is_current
    ? "Present"
    : formatBlitzDate(item.job_end_date || item.end_date_year);

  if (!start && !end) return "";

  return `${start}${start && end ? " - " : ""}${end}`;
}

function getProfileLinkedInUrl(profile: ContactOutProfile) {
  if (profile.linkedin_url) return profile.linkedin_url;

  if (profile.li_vanity) {
    return `https://www.linkedin.com/in/${profile.li_vanity}`;
  }

  return "";
}

function getProfileTitle(profile: ContactOutProfile) {
  return (
    profile.headline ||
    profile.job_title ||
    profile.title ||
    profile.experiences?.[0]?.job_title ||
    ""
  );
}

function getProfilePicture(profile: ContactOutProfile) {
  return profile.profile_picture_url || profile.picture_url || "";
}

function getProfileCompany(profile: ContactOutProfile) {
  return (
    profile.experiences?.[0]?.company_name ||
    profile.company_name ||
    profile.company?.name ||
    ""
  );
}

function getProfileLocation(profile: ContactOutProfile) {
  if (typeof profile.location === "string") {
    return profile.location;
  }

  if (profile.location && typeof profile.location === "object") {
    return [
      profile.location.city,
      profile.location.state_code,
      profile.location.country_code,
    ]
      .filter(Boolean)
      .join(", ");
  }

  return profile.country || "";
}

function getProfiles(
  response: PeopleSearchResponse | null
): NormalizedProfile[] {
  if (!response) return [];

  const resultData = response.data ?? response;

  let entries: {
    linkedinUrl: string;
    profile: ContactOutProfile;
  }[] = [];

  if (Array.isArray(resultData.results)) {
    entries = resultData.results.map((profile) => ({
      linkedinUrl: getProfileLinkedInUrl(profile),
      profile,
    }));
  } else {
    const legacyPayload = response.payload || response.data?.payload;

    if (Array.isArray(legacyPayload?.people)) {
      entries = legacyPayload.people.map((profile) => ({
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
          linkedinUrl: linkedinUrl || getProfileLinkedInUrl(profile),
          profile,
        })
      );
    }
  }

  return entries.map((item, index) => ({
    ...item,
    selectionKey: `${item.linkedinUrl || item.profile.full_name || "profile"}-${index}`,
  }));
}


// ==================================================
// PROFILE CARD
// ==================================================

function ProfileCard({
  linkedinUrl,
  profile,
  selected,
  onSelect,
  emailCredits,
  phoneCredits,
  selectionKey,
  onRevealContact,
  expanded,
  onToggleExpanded,
}: {
  emailCredits: number | null;
  phoneCredits: number | null;
  linkedinUrl: string;
  profile: ContactOutProfile;
  selected: boolean;
  onSelect: (selectionKey: string) => void;
  selectionKey: string;
  expanded: boolean;
  onToggleExpanded: (selectionKey: string) => void;
  onRevealContact?: (
    url: string,
    type: "email" | "phone",
    enrichmentId?: string
  ) => Promise<string[] | ContactExtractionPendingResult | void> | string[] | ContactExtractionPendingResult | void;
}) {
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneNotice, setPhoneNotice] = useState("");
  const [extractedPhones, setExtractedPhones] = useState<string[]>([]);
  const [pendingPhoneEnrichmentId, setPendingPhoneEnrichmentId] = useState<string | null>(null);
  const [phonePending, setPhonePending] = useState(false);
  const phoneRequestInProgressRef = useRef(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailNotice, setEmailNotice] = useState("");
  const [extractedEmails, setExtractedEmails] = useState<string[]>([]);
  const [pendingEmailEnrichmentId, setPendingEmailEnrichmentId] = useState<string | null>(null);
  const [emailPending, setEmailPending] = useState(false);
  const emailRequestInProgressRef = useRef(false);

  const experience = profile.experience ?? [];
  const education = profile.education ?? [];

  const profileTitle = getProfileTitle(profile);
  const profilePicture = getProfilePicture(profile);
  const profileLocation = getProfileLocation(profile);
  const profileCompany = getProfileCompany(profile);
  const emails = Array.from(new Set([
    ...(profile.contact_info?.emails ?? []),
    ...(profile.contact_info?.personal_emails ?? []),
    ...(profile.contact_info?.work_emails ?? []),
  ]));
  const phones = profile.contact_info?.phones ?? [];
  const displayedEmails = Array.from(new Map<string, string>(
    [...emails, ...extractedEmails].map((email) => [email.toLowerCase(), email] as [string, string])
  ).values());

  const visibleExperience = expanded
    ? experience
    : experience.slice(0, 1);

  const visibleEducation = expanded
    ? education
    : education.slice(0, 1);

  const hasSkills = (profile.skills?.length ?? 0) > 0;

  const hasMoreDetails = Boolean(
    experience.length > 1 ||
    education.length > 1 ||
    profile.summary ||
    profile.headline ||
    hasSkills ||
    profile.job_function ||
    profile.seniority
  );

  async function handlePhoneExtraction() {
    console.info("[Phone Extraction] Button clicked.");
    console.info("[Phone Extraction] LinkedIn URL:", linkedinUrl || "(missing)");

    if (!linkedinUrl || !onRevealContact || phoneRequestInProgressRef.current) {
      setPhoneNotice("A LinkedIn profile URL is required to extract a phone number.");
      return;
    }

    phoneRequestInProgressRef.current = true;
    setPhoneLoading(true);
    setPhoneNotice("");
    try {
      const result = await onRevealContact(linkedinUrl, "phone", pendingPhoneEnrichmentId ?? undefined);
      if (result && !Array.isArray(result) && result.pending) {
        setPendingPhoneEnrichmentId(result.enrichmentId);
        setPhonePending(true);
        setPhoneNotice(result.message || "Phone enrichment is still processing. Check again shortly.");
        return;
      }
      const numbers = Array.from(new Set(
        (Array.isArray(result) ? result : [])
          .map((number) => number.trim())
          .filter(Boolean)
      ));
      if (!numbers.length) {
        setPendingPhoneEnrichmentId(null);
        setPhonePending(false);
        console.info("[Phone Extraction] No phone number found for profile:", linkedinUrl);
        setPhoneNotice("No phone number was found.");
        return;
      }
      console.info("[Phone Extraction] Extracted phone number(s):", numbers);
      setPendingPhoneEnrichmentId(null);
      setPhonePending(false);
      setExtractedPhones((current) => Array.from(new Set([...current, ...numbers])));
      setPhoneNotice("");
    } catch (error) {
      console.error("[Phone Extraction] Request failed for profile:", linkedinUrl, {
        error,
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      setPhoneNotice(error instanceof Error ? error.message : "Phone extraction failed. Please try again.");
    } finally {
      phoneRequestInProgressRef.current = false;
      setPhoneLoading(false);
    }
  }

  async function handleEmailExtraction() {
  console.info("[Email Extraction] Button clicked.");
  console.info("[Email Extraction] LinkedIn URL:", linkedinUrl || "(missing)");

  if (!linkedinUrl || !onRevealContact || emailRequestInProgressRef.current) {
    setEmailNotice("A LinkedIn profile URL is required to extract email.");
    return;
  }

  emailRequestInProgressRef.current = true;
  setEmailLoading(true);
  setEmailNotice("");

  try {
    // Start extraction once, or resume an existing enrichment.
    let result = await onRevealContact(
      linkedinUrl,
      "email",
      pendingEmailEnrichmentId ?? undefined
    );

    // Automatically poll the same enrichment ID every 3 seconds.
    while (
      result &&
      !Array.isArray(result) &&
      result.pending
    ) {
      const enrichmentId = result.enrichmentId;

      setPendingEmailEnrichmentId(enrichmentId);
      setEmailPending(true);

      console.info("[Email Extraction] Automatically checking status:", {
        enrichmentId,
        status: result.status,
      });

      await new Promise((resolve) => setTimeout(resolve, 3000));

      // IMPORTANT: Passing the existing ID checks status.
      // It does not start another paid extraction.
      result = await onRevealContact(
        linkedinUrl,
        "email",
        enrichmentId
      );
    }

    const addresses = Array.from(
      new Map<string, string>(
        (Array.isArray(result) ? result : [])
          .map((email) => email.trim())
          .filter(Boolean)
          .map((email) => [
            email.toLowerCase(),
            email,
          ] as [string, string])
      ).values()
    );

    setPendingEmailEnrichmentId(null);
    setEmailPending(false);

    if (!addresses.length) {
      console.info(
        "[Email Extraction] No email found:",
        linkedinUrl
      );

      setEmailNotice("No email found.");
      return;
    }

    console.info(
      "[Email Extraction] Extracted email address(es):",
      addresses
    );

    setExtractedEmails(addresses);
    setEmailNotice("");

  } catch (error) {
    console.error(
      "[Email Extraction] Request failed for profile:",
      linkedinUrl,
      error
    );

    setPendingEmailEnrichmentId(null);
    setEmailPending(false);

    setEmailNotice(
      error instanceof Error
        ? error.message
        : "Email extraction failed. Please try again."
    );

  } finally {
    emailRequestInProgressRef.current = false;
    setEmailLoading(false);
  }
}

  return (
    <article
      className={`people-result-card ${
        selected ? "selected" : ""
      } ${expanded ? "expanded" : ""}`}
    >
      {/* MAIN PROFILE GRID */}
      <div className="people-result-main">

        {/* =================================
            LEFT COLUMN: PROFILE IDENTITY
        ================================= */}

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
                  <LinkedInIcon size={15} />
                  <span>LinkedIn</span>
                  <ExternalLink size={10} />
                </a>
              )}
            </div>

            

            {(profileCompany || profile.department) && (
              <div className="people-result-company" title={[profileCompany, profile.department].filter(Boolean).join(" · ")}>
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

                <span className="people-result-company-name">
                  {profileCompany}{profileCompany && profile.department ? " · " : ""}{profile.department}
                </span>
              </div>
            )}

            {profileLocation && (
              <div className="people-result-location">
                <MapPin size={13} />
                <span>{profileLocation}</span>
              </div>
            )}

            {/* SHOW MORE / LESS - LEFT SIDE BELOW LOCATION */}

            {hasMoreDetails && (
              <button
                type="button"
                className="people-more-button"
                onClick={() => onToggleExpanded(selectionKey)}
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

        {/* =================================
            RIGHT COLUMN: EXPERIENCE & EDUCATION
        ================================= */}

        <div className="people-result-details">

          {/* EXPERIENCE */}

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
                        <small className="people-experience-summary">
                          {item.summary}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EDUCATION */}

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
                        <small className="people-experience-summary">
                          {item.description}
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PROFILE TAGS */}

          {(profile.total_experience !== undefined ||
            profile.decision_maker !== undefined ||
            profile.company_is_b2b != null) && (
            <div className="people-extra-detail people-profile-tags">
              {profile.total_experience !== undefined && (
                <span>
                  {profile.total_experience} years experience
                </span>
              )}

              {profile.decision_maker !== undefined && (
                <span>
                  {profile.decision_maker
                    ? "Decision Maker"
                    : "Not a Decision Maker"}
                </span>
              )}

              {profile.company_is_b2b != null && (
                <span>
                  {profile.company_is_b2b
                    ? "B2B Company"
                    : "Non-B2B Company"}
                </span>
              )}
            </div>
          )}
        </div>

        {/* =================================
            EXPANDED CONTENT
            Starts at the LEFT EDGE of the
            EXPERIENCE / EDUCATION COLUMN.
        ================================= */}

        {expanded && (
          <div className="people-expanded-content">

            {profile.headline && (
              <div className="people-expanded-section">
                <strong>Headline</strong>
                <p>{profile.headline}</p>
              </div>
            )}

            {/* ABOUT */}

            {profile.summary && (
              <div className="people-expanded-section people-about-section">
                <strong>About</strong>
                <p>{profile.summary}</p>
              </div>
            )}

            {/* SKILLS */}

            {hasSkills && (
              <div className="people-expanded-section">
                <strong>Skills</strong>

                <div className="people-skills">
                  {profile.skills!.map((skill, index) => (
                    <span key={`${skill}-${index}`}>
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* JOB FUNCTION / SENIORITY */}

            {(profile.job_function || profile.seniority) && (
              <div className="people-expanded-section people-expanded-tags">
                {profile.job_function && (
                  <span>{profile.job_function}</span>
                )}

                {profile.seniority && (
                  <span>{profile.seniority}</span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="people-result-contact" aria-label="Contact information">
  {extractedPhones.length > 0 ? (
    extractedPhones.map((phone) => (
      <span className="people-contact-result" key={phone}>
        {phone}<CopyContactButton value={phone} type="phone" />
      </span>
    ))
  ) : (
    <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: "4px" }}>
      <button
        type="button"
        className="people-reveal-button"
        onClick={handlePhoneExtraction}
        disabled={
          phoneLoading ||
          !linkedinUrl ||
          !onRevealContact ||
          (phoneCredits !== null && phoneCredits <= 0 && !pendingPhoneEnrichmentId)
        }
        aria-label={phoneLoading ? "Fetching phone details" : "Extract Phone Number"}
      >
        {phoneLoading ? (
          <BlueCircleLoader size={12} label="Fetching phone details" />
        ) : (
          <>
            <Phone size={14} />
            <span style={phoneNotice === "No phone number was found." ? { color: "#dc2626" } : undefined}>
              {phoneNotice === "No phone number was found."
                ? "No phone number found"
                : phonePending
                  ? "Check phone status"
                  : "Extract Phone Number"}
            </span>
          </>
        )}
      </button>

      {phoneCredits !== null &&
        phoneCredits <= 0 &&
        phones.length === 0 &&
        !pendingPhoneEnrichmentId && (
          <small style={{ color: "#dc2626", fontSize: "11px" }}>
            Not enough phone credits
          </small>
        )}
    </div>
  )}

  {extractedEmails.length === 0 &&
    !emailPending &&
    emailNotice !== "No email found." && (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", gap: "4px" }}>
        <button
          type="button"
          className="people-reveal-button"
          onClick={handleEmailExtraction}
          disabled={
            emailLoading ||
            !linkedinUrl ||
            !onRevealContact ||
            (emailCredits !== null && emailCredits <= 0 && !pendingEmailEnrichmentId)
          }
          aria-label={emailLoading ? "Fetching email details" : "Extract Email"}
        >
          {emailLoading ? (
            <BlueCircleLoader size={12} label="Fetching email details" />
          ) : (
            <>
              <Mail size={14} />
              <span>Extract Email</span>
            </>
          )}
        </button>

        {emailCredits !== null &&
          emailCredits <= 0 &&
          displayedEmails.length === 0 &&
          !pendingEmailEnrichmentId && (
            <small style={{ color: "#dc2626", fontSize: "11px" }}>
              Not enough email credits
            </small>
          )}
      </div>
    )}
          {phones.map((phone) => (
            <span className="people-contact-result" key={phone}>
              {phone}<CopyContactButton value={phone} type="phone" />
            </span>
          ))}
          {displayedEmails.map((email) => (
            <span className="people-contact-result" key={email}>
              {email}<CopyContactButton value={email} type="email" />
            </span>
          ))}
          {phonePending ? <span className="people-contact-result"><BlueCircleLoader size={11} label="Phone enrichment is processing" /></span> : phoneNotice && phoneNotice !== "No phone number was found." && <span className="people-contact-result" role="status" aria-live="polite">{phoneNotice}</span>}
          {emailPending && (
  <span className="people-contact-result" role="status" aria-live="polite">
    <BlueCircleLoader size={11} label="Email enrichment is processing" />
    Fetching email...
  </span>
)}

{emailNotice === "No email found." && (
  <span
    className="people-contact-result"
    role="status"
    aria-live="polite"
    style={{ color: "#dc2626" }}
  >
    No email found
  </span>
)}

{emailNotice && emailNotice !== "No email found." && !emailPending && (
  <span
    className="people-contact-result"
    role="status"
    aria-live="polite"
  >
    {emailNotice}
  </span>
)}
        </div>
      </div>
    </article>
  );
}

// ==================================================
// MAIN RESULTS COMPONENT
// ==================================================

export default function PeopleResults({
  data,
  loading = false,
  emailCredits,
  phoneCredits,
  onPageChange,
  onFetchProfilesByLimit,
  onValidateBulkSelection,
  onRevealContact,
  onSaveSelected,
  onExportSelected,
  selectionResetKey = 0,
  selectedProfiles,
  onSelectedProfilesChange,
}: PeopleResultsProps) {
  const [showBulkSelectModal, setShowBulkSelectModal] = useState(false);
const [bulkSelectCount, setBulkSelectCount] = useState("500");
const [bulkSelectLoading, setBulkSelectLoading] = useState(false);
const [bulkSelectError, setBulkSelectError] = useState("");
const bulkSubmissionInProgress = useRef(false);

  const [expandedProfileKey, setExpandedProfileKey] = useState<string | null>(null);

function toggleExpandedProfile(selectionKey: string) {
  setExpandedProfileKey((previous) =>
    previous === selectionKey ? null : selectionKey
  );
}
  useEffect(() => {
    onSelectedProfilesChange([]);
  }, [selectionResetKey, onSelectedProfilesChange]);

  const profiles = useMemo(
    () => getProfiles(data),
    [data]
  );

 const resultData = data?.data ?? data;

const totalResults =
  resultData?.total_results ??
  data?.payload?.total_results ??
  data?.metadata?.total_results ??
  profiles.length;

const nextCursor = resultData?.cursor ?? null;

const [cursorHistory, setCursorHistory] = useState<(string | null)[]>([null]);
const [currentPageIndex, setCurrentPageIndex] = useState(0);

const currentPage = currentPageIndex + 1;
const hasNextPage = Boolean(nextCursor);
const hasPreviousPage = currentPageIndex > 0;



  const selectableKeys = profiles.map(
    ({ selectionKey }) => selectionKey
  );
  const selectedProfileRecords: NormalizedProfile[] = selectedProfiles.map((item, index) => ({
    selectionKey: item.selectionKey ?? `${item.linkedin_url || item.profile.full_name || "profile"}-${index}`,
    linkedinUrl: item.linkedin_url || "",
    profile: item.profile,
  }));
  const selectedProfileKeys = selectedProfileRecords.map(({ selectionKey }) => selectionKey);

  const allSelected =
    selectableKeys.length > 0 &&
    selectableKeys.every((key) =>
      selectedProfileKeys.includes(key)
    );

  function toggleProfile(selectionKey: string) {
    const profile = profiles.find((item) => item.selectionKey === selectionKey);
    if (!profile) return;
    onSelectedProfilesChange((previous) => previous.some((item) => item.selectionKey === selectionKey)
      ? previous.filter((item) => item.selectionKey !== selectionKey)
      : [...previous, {
        selectionKey,
        record_identifier: profile.linkedinUrl || (profile.profile.id != null ? `saleshandy:${profile.profile.id}` : ""),
        linkedin_url: profile.linkedinUrl || undefined,
        profile: profile.profile,
      }]);
  }

  function toggleSelectAll() {
    const currentPageProfiles = profiles.map(({ selectionKey, linkedinUrl, profile }) => ({
      selectionKey,
      record_identifier: linkedinUrl || (profile.id != null ? `saleshandy:${profile.id}` : ""),
      linkedin_url: linkedinUrl || undefined,
      profile,
    }));
    const pageKeys = new Set(selectableKeys);

    onSelectedProfilesChange((previous) => allSelected
      ? previous.filter((item) => !pageKeys.has(item.selectionKey ?? ""))
      : [
          ...previous.filter((item) => !pageKeys.has(item.selectionKey ?? "")),
          ...currentPageProfiles,
        ]);
  }

  function openBulkSelectModal() {
    setBulkSelectCount("500");
    setBulkSelectError("");
    setShowBulkSelectModal(true);
}

async function handleBulkSelectProfiles() {
  const count = Number(bulkSelectCount);

  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 10000
  ) {
    setBulkSelectError(
      "Enter a number between 1 and 10,000."
    );
    return;
  }

  if (!onFetchProfilesByLimit) {
    setBulkSelectError(
      "Bulk profile retrieval is not configured."
    );
    return;
  }

  if (bulkSubmissionInProgress.current) return;
  bulkSubmissionInProgress.current = true;
  setBulkSelectLoading(true);
  setBulkSelectError("");

  try {
    if (!onValidateBulkSelection) throw new Error("Credit verification is unavailable. Please try again.");
    const eligibility = await onValidateBulkSelection(count);
    if (!eligibility.canSaveEmail && !eligibility.canSavePhone) {
      throw new Error("Not enough email or phone credits to select the requested number of profiles.");
    }
    const response = await onFetchProfilesByLimit(count);

    if (!response || response.success === false) {
      throw new Error("Unable to retrieve profiles.");
    }

    const fetchedProfiles = getProfiles(response);

    if (fetchedProfiles.length === 0) {
      throw new Error("No profiles were returned.");
    }

    // Select every profile returned by the vendor.
    onSelectedProfilesChange(fetchedProfiles.map(({ selectionKey, linkedinUrl, profile }) => ({
      selectionKey,
      record_identifier: linkedinUrl || (profile.id != null ? `saleshandy:${profile.id}` : ""),
      linkedin_url: linkedinUrl || undefined,
      profile,
    })));

    // Convert profiles into the existing Save to List format.
    const selectedProfileData: SelectedPeopleProfile[] =
      fetchedProfiles
        .map(({ selectionKey, linkedinUrl, profile }) => {
          const recordIdentifier =
            linkedinUrl ||
            (profile.id != null
              ? `saleshandy:${profile.id}`
              : "");

          return {
            selectionKey,
            record_identifier: recordIdentifier,
            linkedin_url: linkedinUrl || undefined,
            profile,
          };
        })
        .filter((item) => Boolean(item.record_identifier));

    if (selectedProfileData.length === 0) {
      throw new Error(
        "The retrieved profiles do not contain valid identifiers."
      );
    }

    setShowBulkSelectModal(false);

    // Opens the existing Save to List modal.
    onSaveSelected?.(selectedProfileData, eligibility);

  } catch (error) {
    console.error("Bulk profile selection failed:", error);

    setBulkSelectError(
      error instanceof Error
        ? error.message
        : "Unable to retrieve profiles. Please try again."
    );
  } finally {
    bulkSubmissionInProgress.current = false;
    setBulkSelectLoading(false);
  }
}

  function handleSaveSelected() {
    const selectedProfileData: SelectedPeopleProfile[] = selectedProfiles
      .filter((item) => Boolean(item.record_identifier));

    if (selectedProfileData.length > 0) {
      onSaveSelected?.(selectedProfileData);
    } else {
      console.error("No valid profile identifiers found.");
    }
  }

  function handleExportSelected() {
    if (!onExportSelected) return;

    const selectedUrls = selectedProfiles
      .map(({ linkedin_url }) => linkedin_url || "")
      .filter(Boolean);

    if (selectedUrls.length > 0) {
      onExportSelected(selectedUrls);
    }
  }

 function changePage(direction: "next" | "previous") {
  setExpandedProfileKey(null);
  if (loading || !onPageChange) return;

  if (direction === "next") {
    if (!nextCursor) return;

    const nextHistory = [
      ...cursorHistory.slice(0, currentPageIndex + 1),
      nextCursor,
    ];

    setCursorHistory(nextHistory);
    setCurrentPageIndex(currentPageIndex + 1);
    onSelectedProfilesChange([]);

    onPageChange(nextCursor);
    return;
  }

  if (currentPageIndex <= 0) return;

  const previousIndex = currentPageIndex - 1;
  const previousCursor = cursorHistory[previousIndex] ?? null;

  setCurrentPageIndex(previousIndex);
  onSelectedProfilesChange([]);

  onPageChange(previousCursor);
}

  // LOADING STATE

  if (loading) {
    return (
      <section className="people-results">
        <div className="people-results-state">
          <BlueCircleLoader size={20} label="Searching profiles" />
        </div>
      </section>
    );
  }

  // EMPTY STATE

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

      {/* RESULTS HEADER */}

      <header className="results-hero results-hero-people">
        <div className="results-hero-content">
          <div className="results-hero-title">
            <div className="results-hero-icon">
              <Users size={20} strokeWidth={2} />
            </div>
            <div className="results-hero-copy">
              <h2>People</h2>
              <p>Discover and manage your people search results</p>
            </div>
          </div>

          <div className="results-hero-metrics">
            <div className="results-hero-count">
              <strong>{totalResults.toLocaleString("en-US")}</strong>
              <span>Profiles found</span>
            </div>
          </div>
        </div>
      </header>

      {/* SELECTION TOOLBAR */}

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
          </label>
          <button
            type="button"
            className="people-bulk-select-trigger"
            onClick={openBulkSelectModal}
            aria-label="Select a custom number of profiles"
            title="Select a custom number of profiles"
          >
            <ChevronDown size={14} />
          </button>

          <span className="people-selection-divider" />

          <span className="people-selected-count">
            {selectedProfiles.length} selected
          </span>
        </div>

        <div className="people-results-actions">
          {onSaveSelected && (
            <button
              type="button"
              className="results-save-button"
              onClick={handleSaveSelected}
              disabled={selectedProfiles.length === 0}
            >
              <BookmarkPlus size={16} />
              <span>Save to List</span>
            </button>
          )}

          {selectedProfiles.length > 0 && (
            <>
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

{showBulkSelectModal && (
  <div
    className="bulk-select-overlay"
    onClick={() => {
      if (!bulkSelectLoading) {
        setShowBulkSelectModal(false);
      }
    }}
  >
    <div
      className="bulk-select-modal"
      onClick={(event) => event.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-select-title"
    >
      <div className="bulk-select-modal-header">
        <div className="bulk-select-modal-icon">
          <Users size={21} />
        </div>

        <button
          type="button"
          className="bulk-select-close"
          onClick={() => { if (!bulkSelectLoading) { setShowBulkSelectModal(false); setBulkSelectError(""); } }}
          disabled={bulkSelectLoading}
          aria-label="Close modal"
        >
          ×
        </button>
      </div>

      <h3 id="bulk-select-title">
        Select Multiple Profiles
      </h3>

      <p className="bulk-select-description">
        Enter how many profiles you want to retrieve
        and add to your selection.
      </p>

      <label
        htmlFor="bulk-select-count"
        className="bulk-select-label"
      >
        Number of profiles
      </label>

      <input
        id="bulk-select-count"
        type="number"
        min="1"
        max="10000"
        step="1"
        value={bulkSelectCount}
        onChange={(event) => {
          setBulkSelectCount(event.target.value);
          setBulkSelectError("");
        }}
        placeholder="Enter profile count"
        disabled={bulkSelectLoading}
      />

      <span className="bulk-select-hint">
        You can select between 1 and 10,000 profiles,
        subject to your API key's limits.
      </span>

      {bulkSelectError && (
        <p className="bulk-select-error" role="alert">
          {bulkSelectError}
        </p>
      )}

      <div className="bulk-select-modal-actions">
        <button
          type="button"
          className="bulk-select-cancel"
          onClick={() => setShowBulkSelectModal(false)}
          disabled={bulkSelectLoading}
        >
          Cancel
        </button>

        <button
          type="button"
          className="bulk-select-confirm"
          onClick={handleBulkSelectProfiles}
          disabled={bulkSelectLoading}
        >
          {bulkSelectLoading ? (
            <>
              <BlueCircleLoader size={14} label="Retrieving profiles" />
            </>
          ) : (
            <>
              Continue
              <ChevronRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  </div>
)}

      {/* PROFILE LIST */}

      <div className="people-results-list">
  {profiles.map(
    ({ linkedinUrl, profile, selectionKey }) => (
      <div
        key={selectionKey}
        onMouseEnter={() => {
          setExpandedProfileKey((previous) =>
            previous === selectionKey ? previous : null
          );
        }}
      >
        <ProfileCard
          selectionKey={selectionKey}
          linkedinUrl={linkedinUrl}
          profile={profile}
          emailCredits={emailCredits}
          phoneCredits={phoneCredits}
          selected={selectedProfileKeys.includes(selectionKey)}
          onSelect={toggleProfile}
          onRevealContact={onRevealContact}
          expanded={expandedProfileKey === selectionKey}
          onToggleExpanded={toggleExpandedProfile}
        />
      </div>
    )
  )}
</div>

      {/* PAGINATION */}

      {(hasPreviousPage || hasNextPage) && (
  <div className="people-results-pagination">
    <span>
      Page {currentPage}
    </span>

    <div className="people-pagination-buttons">
      <button
        type="button"
        disabled={!hasPreviousPage || loading}
        onClick={() => changePage("previous")}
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
        disabled={!hasNextPage || loading}
        onClick={() => changePage("next")}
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
