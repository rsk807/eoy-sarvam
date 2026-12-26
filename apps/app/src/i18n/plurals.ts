/** Where nothing also takes the form for one, as in "0 ऐप". Elsewhere only 1 does. */
const ZERO_LIKE_ONE = new Set(["bn", "gu", "hi", "kn", "pa"]);

/** The CLDR rules for whole numbers in our languages, which all have just these two forms. */
export class PluralRules {
  readonly #zeroLikeOne: boolean;

  constructor(locale: string) {
    this.#zeroLikeOne = ZERO_LIKE_ONE.has(locale.slice(0, 2));
  }

  select(count: number) {
    return count === 1 || (count === 0 && this.#zeroLikeOne) ? "one" : "other";
  }

  resolvedOptions() {
    return { pluralCategories: ["one", "other"] };
  }
}

/** Hermes has no Intl.PluralRules, and without it i18next uses the wrong form and says nothing. */
export const addPluralRules = () => {
  if (!("PluralRules" in Intl)) {
    Object.defineProperty(Intl, "PluralRules", { value: PluralRules });
  }
};
