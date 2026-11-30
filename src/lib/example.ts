import { type Analysis } from "./schema";

export const example: Analysis = {
  document: {
    fileName: "oferta-demo.pdf",
    pages: 2,
    language: "pl",
    type: "oferta",
    title: "Oferta wdrożenia sklepu internetowego",
    date: "2026-11-20",
  },
  summary:
    "Pracownia Forma proponuje wdrożenie sklepu internetowego dla firmy Dobry Las. Oferta obejmuje projekt, konfigurację katalogu i szkolenie zespołu za 8 900 PLN netto. Wdrożenie ma zakończyć się 18 stycznia 2027 roku, a oferta jest ważna do 4 grudnia 2026 roku.",
  keyPoints: [
    "Zakres obejmuje projekt sklepu, konfigurację katalogu i szkolenie.",
    "Koszt wdrożenia wynosi 8 900 PLN netto.",
    "Planowany koniec wdrożenia to 18 stycznia 2027 roku.",
  ],
  entities: { organizations: ["Pracownia Forma", "Dobry Las"], people: [] },
  amounts: [
    { value: 8900, currency: "PLN", context: "wdrożenie sklepu netto" },
  ],
  dates: [
    { date: "2026-12-04", context: "ważność oferty" },
    { date: "2027-01-18", context: "planowany koniec wdrożenia" },
  ],
  keywords: ["sklep internetowy", "katalog produktów", "szkolenie"],
};
