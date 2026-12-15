// The reading interests a reader can pick (saved on their profile) and filter
// Explore by. Labels live in messages ("interests.<id>"); what each one means
// for every source is in lib/sources/categories.ts.

export const interestIds = [
  "novels",
  "business",
  "selfDevelopment",
  "history",
  "religion",
  "philosophy",
  "psychology",
  "science",
  "technology",
  "health",
  "poetry",
  "politics",
] as const;
export type InterestId = (typeof interestIds)[number];

export const isInterest = (v: unknown): v is InterestId => (interestIds as readonly unknown[]).includes(v);

/** Known interests only, each once, in the list's order. */
export const cleanInterests = (values: unknown[]): InterestId[] => interestIds.filter((id) => values.includes(id));
