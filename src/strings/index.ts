import { en, type Strings } from './en';

// Add languages here later, e.g. `fr`. Picks English for now.
const languages: Record<string, Strings> = { en };
export const t: Strings = languages.en;
