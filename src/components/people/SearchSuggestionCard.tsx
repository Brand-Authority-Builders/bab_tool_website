import { Search } from "lucide-react";
import { SearchSuggestion } from "./suggestions";

interface Props {
  suggestion: SearchSuggestion;
  onTry: (query: string) => void;
}

export default function SearchSuggestionCard({
  suggestion,
  onTry,
}: Props) {
  return (
    <div className="suggestion-card">
      <div className="suggestion-content">
        <h3>{suggestion.title}</h3>
        <p>{suggestion.description}</p>
      </div>

      <button
        className="try-button"
        onClick={() => onTry(suggestion.query)}
      >
        <Search size={17} />
        Try this
      </button>
    </div>
  );
}