export interface SearchSuggestion {
  id: number;
  title: string;
  description: string;
  query: string;
}

export const suggestions: SearchSuggestion[] = [
  {
    id: 1,
    title: "Find Software Engineers in SF",
    description: "Search by job titles and location",
    query: "Find Software Engineers in San Francisco",
  },
  {
    id: 2,
    title: "Find Bill Gates' contact info",
    description: "Search by prospect's name",
    query: "Find Bill Gates contact information",
  },
  {
    id: 3,
    title: "Find HR Managers in New York",
    description: "Search by job function and location",
    query: "Find HR Managers in New York",
  },
  {
    id: 4,
    title: "Find Marketing Directors",
    description: "Discover marketing decision makers",
    query: "Find Marketing Directors",
  },
  {
    id: 5,
    title: "Find CEOs at startups",
    description: "Search founders and executives",
    query: "Find CEOs at startups",
  },
  {
    id: 6,
    title: "Find Product Managers",
    description: "Search professionals by job title",
    query: "Find Product Managers",
  },
  {
    id: 7,
    title: "Find recruiters in London",
    description: "Search by location and job function",
    query: "Find recruiters in London",
  },
  {
    id: 8,
    title: "Find CTOs in technology companies",
    description: "Find technology decision makers",
    query: "Find CTOs in technology companies",
  },
];