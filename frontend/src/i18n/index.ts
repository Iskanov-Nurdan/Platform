import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ky from "./ky.json";
import ru from "./ru.json";
import uz from "./uz.json";

export type Lang = "ky" | "ru" | "uz";

function storedLang(): Lang {
  try {
    const v = localStorage.getItem("lang");
    return v === "ru" || v === "uz" ? v : "ky";
  } catch {
    return "ky";
  }
}

i18n.use(initReactI18next).init({
  resources: { ky: { translation: ky }, ru: { translation: ru }, uz: { translation: uz } },
  lng: storedLang(),
  fallbackLng: "ru",
  keySeparator: false,
  interpolation: { escapeValue: false },
});

i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
  try {
    localStorage.setItem("lang", lng);
  } catch {
    /* ignore */
  }
});
document.documentElement.lang = i18n.language;

export default i18n;
