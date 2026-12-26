import { setI18n } from "react-i18next";

import { createI18n } from "@/i18n/create";
import { LANGUAGES } from "@/languages";
import { useSettings } from "@/settings";

const i18n = createI18n(useSettings.getState().language);
setI18n(i18n);

useSettings.subscribe(({ language }, before) => {
  if (language !== before.language) {
    void i18n.changeLanguage(LANGUAGES[language].locale);
  }
});
