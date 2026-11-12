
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
} from "lucide-react";

export interface Company {
  id?: number;
  name?: string;
  address?: string; // Add this

  // Links
  url?: string;
  domain?: string;
  email_domain?: string;
  website?: string;

  // Description
  overview?: string;
  description?: string;

  // Company details
  type?: string;
  size?: number;
  employees?: number;
  country?: string;
  revenue?: number;
  founded_at?: number;
  industry?: string;
  headquarter?: string;
  location?: string;

  // Logo
  logo_url?: string;
  logo?: string;

  specialties?: string[];
  technologies?: string[];
  locations?: string[];
  followers?: number;

  funding?: {
    total_funding_usd?: number;
    funding_status?: string;
    latest_date?: string;
    number_of_funding_rounds?: number;
  };
}

interface CompanyCardProps {
  company: Company;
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

export default function CompanyCard({ company }: CompanyCardProps) {
  const [expanded, setExpanded] = useState(false);

  const description =
    company.overview || company.description || "";

  const location =
    company.headquarter ||
    company.location ||
    company.address ||
    company.country;

  const website = company.website;
  const linkedinUrl = company.url;

  const logoText =
    company.logo && !company.logo.startsWith("http")
      ? company.logo
      : company.name?.charAt(0)?.toUpperCase() || "C";

  const logoUrl =
    company.logo_url ||
    (company.logo?.startsWith("http") ? company.logo : undefined);

  const hasLongDescription = description.length > 160;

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
              <div className="company-card-location" title={location}>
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
                    onClick={() => setExpanded((value) => !value)}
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

            {(company.employees !== undefined ||
              company.size !== undefined) && (
              <span>
                <Users size={13} />
                {(company.employees ?? company.size)?.toLocaleString()} employees
              </span>
            )}

            {company.revenue !== undefined && (
              <span>
                <DollarSign size={13} />
                {formatRevenue(company.revenue)}
              </span>
            )}

            {company.founded_at && (
              <span>
                <CalendarDays size={13} />
                Founded {company.founded_at}
              </span>
            )}
          </div>

          {company.technologies &&
            company.technologies.length > 0 && (
              <div className="company-card-technologies">
                {company.technologies.slice(0, 5).map((technology) => (
                  <span key={technology}>{technology}</span>
                ))}

                {company.technologies.length > 5 && (
                  <span className="company-more-technologies">
                    +{company.technologies.length - 5}
                  </span>
                )}
              </div>
            )}
        </div>

        <div className="company-card-contact" aria-label="Company contact actions">
          <button
            type="button"
            className="company-contact-button"
            disabled
            title="Contact extraction is not available for company results"
          >
            <Phone size={14} />
            Extract Phone Number
          </button>
          <button
            type="button"
            className="company-contact-button"
            disabled
            title="Contact extraction is not available for company results"
          >
            <Mail size={14} />
            Extract Email
          </button>
        </div>
      </div>
    </article>
  );
}
