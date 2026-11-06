"use client";

import { useState } from "react";
import { ChevronDown, Play } from "lucide-react";
import { suggestions } from "./suggestions";
import SearchSuggestionCard from "./SearchSuggestionCard";

export default function PeopleSearchLanding() {
  const [showMore, setShowMore] = useState(false);

  const [selectedQuery, setSelectedQuery] = useState("");

  const visibleSuggestions = showMore
    ? suggestions
    : suggestions.slice(0, 2);

  const handleTry = (query: string) => {
    setSelectedQuery(query);

    // This will be connected to the actual search functionality later.
    console.log("Selected search:", query);
  };

  return (
    <div className="people-landing">
      <div className="people-landing-content">
        <h1>Let's start searching!</h1>

        <div className="suggestions-grid">
          {visibleSuggestions.map((suggestion) => (
            <SearchSuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              onTry={handleTry}
            />
          ))}
        </div>

        <button
          className="show-more-button"
          onClick={() => setShowMore(!showMore)}
        >
          {showMore ? "Show less" : "Show more (6)"}
          <ChevronDown
            size={16}
            className={showMore ? "rotated" : ""}
          />
        </button>

        <div className="or-divider">
          <span />
          <p>OR</p>
          <span />
        </div>

        <div className="promo-section">
          <h2>
            Find emails and phones for 350M+
            <br />
            professionals
          </h2>

          <div className="promo-video">
            <div className="promo-placeholder">
              <div className="mini-dashboard">
                <div className="mini-sidebar">
                  <strong>ContactOut</strong>
                  <span>⌕ Search</span>
                  <span>☷ Lists</span>
                  <span>♧ Campaigns</span>
                  <span>⚙ Settings</span>
                </div>

                <div className="mini-main">
                  <div className="mini-tabs">People　 Companies</div>
                  <div className="mini-fields">
                    <span>Name</span>
                    <span>Job title</span>
                    <span>Seniority</span>
                    <span>Department</span>
                    <span>Skills</span>
                  </div>
                </div>

                <div className="mini-results">
                  <strong>Search results</strong>
                  <span>👤 Mark Cuban</span>
                  <span>👤 Liz Ryan</span>
                  <span>👤 Mike Bloomberg</span>
                  <span>👤 Business professionals</span>
                </div>
              </div>

              <button
                className="promo-play"
                aria-label="Play promotional video"
                onClick={() => alert("Promotional video will be connected later.")}
              >
                <Play size={28} fill="currentColor" />
              </button>
            </div>
          </div>
        </div>

        {selectedQuery && (
          <div className="selected-query">
            Selected search: <strong>{selectedQuery}</strong>
          </div>
        )}
      </div>
    </div>
  );
}