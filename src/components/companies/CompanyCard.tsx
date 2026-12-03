
"use client";

import { useState } from "react";
import {
  ExternalLink,
  MapPin,
  ChevronDown,
  Users,
  BriefcaseBusiness,
  CalendarDays,
  DollarSign,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";

export interface Company {
  // Blitz identifiers
  id?: number;
  linkedin_id?: number | string;
  linkedin_url?: string;

  // Basic information
  name?: string;
  about?: string | null;
  specialties?: string[] | null;

  // Links
  url?: string;
  domain?: string;
  email_domain?: string;
  website?: string;

  // Company details
  type?: string;
  size?: string | number;
  employees?: number;
  employees_on_linkedin?: number;
  country?: string;
  revenue?: number;
  revenue_range?: string | null;
  founded_at?: number | null;
  founded_year?: number | null;
  industry?: string;

  // Headquarters
  headquarter?: string;
  location?: string;
  address?: string;

  hq?: {
    city?: string | null;
    state?: string | null;
    country_code?: string | null;
    country_name?: string | null;
    region?: string | null;
    continent?: string | null;
  } | null;

  // Logo
  logo_url?: string;
  logo?: string;

  // Additional information
  followers?: number | null;
  technologies?: string[];
  locations?: string[];

  funding?: {
    total_funding_usd?: number;
    funding_status?: string;
    latest_date?: string;
    number_of_funding_rounds?: number;
  };

  [key: string]: unknown;
}

export type CompanyContactExtractionResult =
  | string[]
  | {
      pending: true;
      enrichmentId: string;
      message?: string;
      status?: string;
    }
  | void;

export type CompanyContactExtractor = (
  linkedinUrl: string,
  type: "email" | "phone",
  enrichmentId?: string
) =>
  | Promise<CompanyContactExtractionResult>
  | CompanyContactExtractionResult;

interface CompanyCardProps {
  company: Company;
  emailCredits: number | null;
  phoneCredits: number | null;
  onRevealContact?: CompanyContactExtractor;
}

function formatRevenue(value?: number) {
  if (value === undefined || value === null) return null;

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatExternalUrl(value?: string) {
  if (!value) return "";

  return value.startsWith("http") ? value : `https://${value}`;
}

function LinkedInIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.45 2H3.55C2.69 2 2 2.68 2 3.52v16.96c0 .84.69 1.52 1.55 1.52h16.9c.86 0 1.55-.68 1.55-1.52V3.52c0-.84-.69-1.52-1.55-1.52ZM8.1 18.45H5.12V9.03H8.1v9.42ZM6.61 7.74a1.73 1.73 0 1 1 0-3.46 1.73 1.73 0 0 1 0 3.46Zm12.04 10.71h-2.97v-4.58c0-1.09-.02-2.49-1.52-2.49-1.52 0-1.75 1.19-1.75 2.41v4.66H9.44V9.03h2.85v1.29h.04c.4-.75 1.37-1.53 2.82-1.53 3.01 0 3.56 1.98 3.56 4.55v5.11h-.06Z" />
    </svg>
  );
}

export default function CompanyCard({
  company,
  emailCredits,
  phoneCredits,
  onRevealContact,
}: CompanyCardProps) {
  const [expanded, setExpanded] = useState(false);

  const [emailLoading, setEmailLoading] = useState(false);
  const [phoneLoading, setPhoneLoading] = useState(false);

  const [extractedEmails, setExtractedEmails] = useState<string[]>([]);
  const [extractedPhones, setExtractedPhones] = useState<string[]>([]);

  const [pendingEmailEnrichmentId, setPendingEmailEnrichmentId] = useState("");
  const [pendingPhoneEnrichmentId, setPendingPhoneEnrichmentId] = useState("");

  const [emailNotice, setEmailNotice] = useState("");
  const [phoneNotice, setPhoneNotice] = useState("");

  // Blitz description
  const description = [
  company.about,
  company.overview,
  company.description,
].find(
  (value): value is string =>
    typeof value === "string" && value.trim().length > 0
) ?? "";
const hasLongDescription = description.length > 160;

  // Blitz headquarters
  const blitzLocation = [
    company.hq?.city,
    company.hq?.state,
    company.hq?.country_name,
  ]
    .filter(Boolean)
    .join(", ");

  const location =
    blitzLocation ||
    company.headquarter ||
    company.location ||
    company.address ||
    company.country ||
    "";

  const website = company.website || company.domain || "";

  const linkedinUrl =
    company.linkedin_url ||
    company.url ||
    "";

  const employeeCount =
    company.employees_on_linkedin ??
    company.employees ??
    undefined;

  const employeeRange =
    typeof company.size === "string"
      ? company.size
      : undefined;

  const revenueRange = company.revenue_range;

  const foundedYear =
    company.founded_year ??
    company.founded_at;

  const specialties = Array.isArray(company.specialties)
    ? company.specialties
    : [];

  const logoText =
    company.logo && !company.logo.startsWith("http")
      ? company.logo
      : company.name?.charAt(0)?.toUpperCase() || "C";

  const logoUrl =
    company.logo_url ||
    (company.logo?.startsWith("http")
      ? company.logo
      : undefined);

    async function handleEmailExtraction() {
    if (!linkedinUrl || !onRevealContact || emailLoading) return;

    setEmailLoading(true);
    setEmailNotice("");

    try {
      let result = await onRevealContact(
        linkedinUrl,
        "email",
        pendingEmailEnrichmentId || undefined
      );

      while (
        result &&
        !Array.isArray(result) &&
        "pending" in result &&
        result.pending
      ) {
        const enrichmentId = result.enrichmentId;

        setPendingEmailEnrichmentId(enrichmentId);

        await new Promise((resolve) => setTimeout(resolve, 3000));

        result = await onRevealContact(
          linkedinUrl,
          "email",
          enrichmentId
        );
      }

      setPendingEmailEnrichmentId("");

      if (Array.isArray(result) && result.length > 0) {
        setExtractedEmails(result);
      } else {
        setEmailNotice("No email found.");
      }
    } catch (error) {
      setEmailNotice(
        error instanceof Error ? error.message : "Email extraction failed."
      );
    } finally {
      setEmailLoading(false);
    }
  }

  async function handlePhoneExtraction() {
    if (!linkedinUrl || !onRevealContact || phoneLoading) return;

    setPhoneLoading(true);
    setPhoneNotice("");

    try {
      const result = await onRevealContact(
        linkedinUrl,
        "phone",
        pendingPhoneEnrichmentId || undefined
      );

      if (
        result &&
        !Array.isArray(result) &&
        "pending" in result &&
        result.pending
      ) {
        setPendingPhoneEnrichmentId(result.enrichmentId);
        setPhoneNotice("Phone extraction is still processing.");
        return;
      }

      setPendingPhoneEnrichmentId("");

      if (Array.isArray(result) && result.length > 0) {
        setExtractedPhones(result);
      } else {
        setPhoneNotice("No phone number found.");
      }
    } catch (error) {
      setPhoneNotice(
        error instanceof Error ? error.message : "Phone extraction failed."
      );
    } finally {
      setPhoneLoading(false);
    }
  }
      

  return (
    <article className="company-card">
      <div className="company-card-main">
        <div className="company-card-identity">
          <div className="company-card-logo">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${company.name || "Company"} logo`}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <span>{logoText}</span>
            )}
          </div>

          <div className="company-card-content">
            <div className="company-card-heading">
              <h3 title={company.name || "Unknown company"}>
                {company.name || "Unknown company"}
              </h3>

              <div className="company-card-links">
                {website && (
                  <a
                    href={formatExternalUrl(website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Visit website"
                    aria-label="Visit company website"
                  >
                    <ExternalLink size={15} />
                  </a>
                )}

                {linkedinUrl && (
                  <a
                    className="company-card-link-linkedin"
                    href={formatExternalUrl(linkedinUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="View LinkedIn profile"
                    aria-label="View LinkedIn company profile"
                  >
                    <LinkedInIcon />
                  </a>
                )}
              </div>
            </div>

            {location && (
              <div
                className="company-card-location"
                title={location}
              >
                <MapPin size={13} />
                <span>{location}</span>
              </div>
            )}

            {description && (
              <div className="company-card-description">
                <p>
                  {expanded || !hasLongDescription
                    ? description
                    : `${description.slice(0, 160)}...`}
                </p>

                {hasLongDescription && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpanded((value) => !value)
                    }
                    aria-expanded={expanded}
                  >
                    {expanded ? "Show less" : "Show more"}
                    <ChevronDown
                      size={13}
                      className={expanded ? "rotated" : ""}
                    />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="company-card-info">
          <div className="company-card-details">
            {company.industry && (
              <span>
                <BriefcaseBusiness size={13} />
                {company.industry}
              </span>
            )}

            {employeeRange && (
              <span>
                <Users size={13} />
                {employeeRange} employees
              </span>
            )}

            {!employeeRange && employeeCount !== undefined && (
              <span>
                <Users size={13} />
                {employeeCount.toLocaleString("en-US")} employees
              </span>
            )}

            {revenueRange && (
              <span>
                <DollarSign size={13} />
                {revenueRange}
              </span>
            )}

            {!revenueRange && company.revenue !== undefined && (
              <span>
                <DollarSign size={13} />
                {formatRevenue(company.revenue)}
              </span>
            )}

            {foundedYear && (
              <span>
                <CalendarDays size={13} />
                Founded {foundedYear}
              </span>
            )}

            {company.followers !== undefined &&
              company.followers !== null && (
                <span>
                  <UserRound size={13} />
                  {company.followers.toLocaleString("en-US")} followers
                </span>
              )}
          </div>

          {specialties.length > 0 && (
            <div className="company-card-technologies">
              {specialties.slice(0, 5).map((specialty, index) => (
                <span key={`${specialty}-${index}`}>
                  {specialty}
                </span>
              ))}

              {specialties.length > 5 && (
                <span className="company-more-technologies">
                  +{specialties.length - 5}
                </span>
              )}
            </div>
          )}
        </div>

        <div
  className="company-card-contact"
  aria-label="Company contact actions"
>
  {extractedPhones.length > 0 ? (
    extractedPhones.map((phone) => (
      <span className="company-contact-button" key={phone}>
        <Phone size={14} />
        {phone}
      </span>
    ))
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <button
        type="button"
        className="company-contact-button"
        onClick={handlePhoneExtraction}
        disabled={
          phoneLoading ||
          !linkedinUrl ||
          !onRevealContact ||
          (phoneCredits !== null &&
            phoneCredits <= 0 &&
            !pendingPhoneEnrichmentId)
        }
      >
        {phoneLoading ? (
          "Checking..."
        ) : (
          <>
            <Phone size={14} />
            {pendingPhoneEnrichmentId
              ? "Check Phone Status"
              : "Extract Phone Number"}
          </>
        )}
      </button>

      {phoneCredits !== null &&
        phoneCredits <= 0 &&
        !pendingPhoneEnrichmentId && (
          <small style={{ color: "#dc2626", fontSize: "11px" }}>
            Not enough phone credits
          </small>
        )}

      {phoneNotice && (
        <small style={{ color: "#dc2626", fontSize: "11px" }}>
          {phoneNotice}
        </small>
      )}
    </div>
  )}

  {extractedEmails.length > 0 ? (
    extractedEmails.map((email) => (
      <span className="company-contact-button" key={email}>
        <Mail size={14} />
        {email}
      </span>
    ))
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <button
        type="button"
        className="company-contact-button"
        onClick={handleEmailExtraction}
        disabled={
          emailLoading ||
          !linkedinUrl ||
          !onRevealContact ||
          (emailCredits !== null &&
            emailCredits <= 0 &&
            !pendingEmailEnrichmentId)
        }
      >
        {emailLoading ? (
          "Checking..."
        ) : (
          <>
            <Mail size={14} />
            Extract Email
          </>
        )}
      </button>

      {emailCredits !== null &&
        emailCredits <= 0 &&
        !pendingEmailEnrichmentId && (
          <small style={{ color: "#dc2626", fontSize: "11px" }}>
            Not enough email credits
          </small>
        )}

      {emailNotice && (
        <small style={{ color: "#dc2626", fontSize: "11px" }}>
          {emailNotice}
        </small>
      )}
    </div>
  )}
</div>
      </div>
    </article>
  );
}
