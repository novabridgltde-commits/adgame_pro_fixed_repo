/**
 * CoverageSelector v2 — Sélection hiérarchique de villes
 * Tunisie (24 gouvernorats) + pays étrangers (France, Algérie, Italie, Libye)
 * Tarification : pack 400 DT (3 villes TN incluses)
 *   + 100 DT / ville TN sup.
 *   + 200 DT / ville étrangère
 */
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2 } from "lucide-react";

// ── Tarification ───────────────────────────────────────────────
const BASE_PACK = 400;      // 3 villes TN incluses
const INCLUDED_TN = 3;
const PRICE_TN_EXTRA = 100; // DT / ville TN supplémentaire
const PRICE_FOREIGN = 200;  // DT / ville étrangère

// ── Données villes ─────────────────────────────────────────────
const TUNISIA_CITIES = [
  { id: "tn-tunis",       name: "Tunis",         note: "Couvert ✅" },
  { id: "tn-ariana",      name: "Ariana",        note: "Grand Tunis ✅" },
  { id: "tn-ben-arous",   name: "Ben Arous",     note: "Grand Tunis ✅" },
  { id: "tn-manouba",     name: "Manouba",       note: "Grand Tunis ✅" },
  { id: "tn-nabeul",      name: "Nabeul",        note: "Couvert ✅" },
  { id: "tn-zaghouan",    name: "Zaghouan",      note: "Bientôt disponible" },
  { id: "tn-bizerte",     name: "Bizerte",       note: "Couvert ✅" },
  { id: "tn-beja",        name: "Béja",          note: "Bientôt disponible" },
  { id: "tn-jendouba",    name: "Jendouba",      note: "Bientôt disponible" },
  { id: "tn-kef",         name: "Le Kef",        note: "Bientôt disponible" },
  { id: "tn-siliana",     name: "Siliana",       note: "Bientôt disponible" },
  { id: "tn-sousse",      name: "Sousse",        note: "Couvert ✅" },
  { id: "tn-monastir",    name: "Monastir",      note: "Couvert ✅" },
  { id: "tn-mahdia",      name: "Mahdia",        note: "Bientôt disponible" },
  { id: "tn-sfax",        name: "Sfax",          note: "Couvert ✅" },
  { id: "tn-kairouan",    name: "Kairouan",      note: "Couvert ✅" },
  { id: "tn-kasserine",   name: "Kasserine",     note: "Bientôt disponible" },
  { id: "tn-sidi-bouzid", name: "Sidi Bouzid",  note: "Bientôt disponible" },
  { id: "tn-gabes",       name: "Gabès",         note: "Couvert ✅" },
  { id: "tn-mednine",     name: "Médenine",      note: "Couvert ✅" },
  { id: "tn-tataouine",   name: "Tataouine",     note: "Bientôt disponible" },
  { id: "tn-gafsa",       name: "Gafsa",         note: "Bientôt disponible" },
  { id: "tn-tozeur",      name: "Tozeur",        note: "Bientôt disponible" },
  { id: "tn-kebili",      name: "Kébili",        note: "Bientôt disponible" },
];

const FOREIGN_COUNTRIES = [
  {
    code: "FR", name: "France", flag: "🇫🇷",
    cities: [
      { id: "fr-paris",     name: "Paris",     note: "Couvert ✅" },
      { id: "fr-marseille", name: "Marseille", note: "Couvert ✅" },
      { id: "fr-lyon",      name: "Lyon",      note: "Couvert ✅" },
      { id: "fr-nice",      name: "Nice",      note: "Couvert ✅" },
      { id: "fr-strasbourg",name: "Strasbourg",note: "Bientôt disponible" },
    ]
  },
  {
    code: "DZ", name: "Algérie", flag: "🇩🇿",
    cities: [
      { id: "dz-alger",     name: "Alger",     note: "Couvert ✅" },
      { id: "dz-oran",      name: "Oran",      note: "Couvert ✅" },
      { id: "dz-constantine",name:"Constantine",note: "Bientôt disponible" },
      { id: "dz-annaba",    name: "Annaba",    note: "Bientôt disponible" },
    ]
  },
  {
    code: "IT", name: "Italie", flag: "🇮🇹",
    cities: [
      { id: "it-rome",      name: "Rome",      note: "Couvert ✅" },
      { id: "it-milan",     name: "Milan",     note: "Couvert ✅" },
      { id: "it-naples",    name: "Naples",    note: "Bientôt disponible" },
    ]
  },
  {
    code: "LY", name: "Libye", flag: "🇱🇾",
    cities: [
      { id: "ly-tripoli",   name: "Tripoli",   note: "Couvert ✅" },
      { id: "ly-benghazi",  name: "Benghazi",  note: "Bientôt disponible" },
    ]
  },
];

// ── Composant principal ────────────────────────────────────────
export function CoverageSelector({ onCitiesChange, onPriceChange }) {
  const [selected, setSelected] = useState(new Set());
  const [activeCountry, setActiveCountry] = useState(null); // null = Tunisia

  const isCovered = (note) => note.includes("✅");

  const toggle = (id) => {
    const city = findCity(id);
    if (!city || !isCovered(city.note)) return; // villes non couvertes non sélectionnables

    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const findCity = (id) => {
    const tn = TUNISIA_CITIES.find(c => c.id === id);
    if (tn) return { ...tn, isForeign: false };
    for (const country of FOREIGN_COUNTRIES) {
      const c = country.cities.find(c => c.id === id);
      if (c) return { ...c, isForeign: true };
    }
    return null;
  };

  // Calcul du prix en temps réel
  useEffect(() => {
    let tnCount = 0, foreignCount = 0;
    for (const id of selected) {
      const city = findCity(id);
      if (city?.isForeign) foreignCount++;
      else tnCount++;
    }
    const extraTn = Math.max(0, tnCount - INCLUDED_TN) * PRICE_TN_EXTRA;
    const price = BASE_PACK + extraTn + foreignCount * PRICE_FOREIGN;
    onPriceChange?.(price);
    onCitiesChange?.([...selected]);
  }, [selected]);

  const tnSelected = [...selected].filter(id => TUNISIA_CITIES.find(c => c.id === id)).length;
  const foreignSelected = [...selected].filter(id => !TUNISIA_CITIES.find(c => c.id === id)).length;
  const totalPrice = BASE_PACK + Math.max(0, tnSelected - INCLUDED_TN) * PRICE_TN_EXTRA + foreignSelected * PRICE_FOREIGN;

  const currentCities = activeCountry
    ? FOREIGN_COUNTRIES.find(c => c.code === activeCountry)?.cities ?? []
    : TUNISIA_CITIES;

  return (
    <div className="space-y-4">
      {/* Sélecteur de pays */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCountry(null)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
            !activeCountry
              ? "bg-purple-600 text-white border-purple-600"
              : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-purple-400"
          }`}
        >
          🇹🇳 Tunisie
          {tnSelected > 0 && (
            <Badge className="ml-1 h-4 min-w-4 px-1 text-[10px] bg-white text-purple-700">{tnSelected}</Badge>
          )}
        </button>
        {FOREIGN_COUNTRIES.map(country => {
          const cnt = country.cities.filter(c => selected.has(c.id)).length;
          return (
            <button
              key={country.code}
              onClick={() => setActiveCountry(country.code)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors ${
                activeCountry === country.code
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-blue-400"
              }`}
            >
              {country.flag} {country.name}
              {cnt > 0 && (
                <Badge className="ml-1 h-4 min-w-4 px-1 text-[10px] bg-white text-blue-700">{cnt}</Badge>
              )}
            </button>
          );
        })}
      </div>

      {/* Tarification */}
      <Card className="border-purple-200 bg-purple-50 dark:bg-purple-950/20">
        <CardContent className="py-3 flex flex-wrap gap-4 text-sm">
          <span>📦 Pack base : <strong>400 DT</strong> (3 villes TN incluses)</span>
          <span>🇹🇳 Ville TN sup. : <strong>+100 DT</strong></span>
          <span>🌍 Ville étrangère : <strong>+200 DT</strong></span>
        </CardContent>
      </Card>

      {/* Grille de villes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            {activeCountry
              ? `${FOREIGN_COUNTRIES.find(c => c.code === activeCountry)?.flag} ${FOREIGN_COUNTRIES.find(c => c.code === activeCountry)?.name}`
              : "🇹🇳 Gouvernorats tunisiens"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {currentCities.map(city => {
              const covered = isCovered(city.note);
              const isSelected = selected.has(city.id);
              return (
                <button
                  key={city.id}
                  onClick={() => toggle(city.id)}
                  disabled={!covered}
                  className={`relative text-left px-3 py-2 rounded-lg border text-sm transition-all ${
                    !covered
                      ? "opacity-40 cursor-not-allowed bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700"
                      : isSelected
                      ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                      : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 hover:border-purple-400 cursor-pointer"
                  }`}
                >
                  <span className="font-medium">{city.name}</span>
                  <span className={`block text-[11px] mt-0.5 ${isSelected ? "text-purple-100" : "text-gray-400"}`}>
                    {covered ? "✅ Disponible" : "⏳ Bientôt"}
                  </span>
                  {!covered && (
                    <span className="absolute top-1 right-1 text-[10px] text-orange-500 font-semibold">bientôt</span>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Villes non couvertes alert */}
      {currentCities.some(c => !isCovered(c.note)) && (
        <Alert className="border-orange-200 bg-orange-50 dark:bg-orange-950/20">
          <AlertCircle className="h-4 w-4 text-orange-500" />
          <AlertDescription className="text-sm text-orange-700 dark:text-orange-300">
            Certaines villes ne sont pas encore couvertes. Elles seront disponibles prochainement — vous serez notifié dès leur ouverture.
          </AlertDescription>
        </Alert>
      )}

      {/* Résumé sélection + Prix total */}
      {selected.size > 0 && (
        <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
          <CardContent className="py-3 space-y-2">
            <div className="flex flex-wrap gap-1">
              {[...selected].map(id => {
                const city = findCity(id);
                return city ? (
                  <Badge key={id} variant="secondary" className="gap-1">
                    {city.isForeign ? "🌍" : "🇹🇳"} {city.name}
                    <button onClick={() => toggle(id)} className="ml-0.5 opacity-60 hover:opacity-100">×</button>
                  </Badge>
                ) : null;
              })}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-green-200">
              <span className="text-sm text-green-700 dark:text-green-300">
                {tnSelected} ville{tnSelected > 1 ? "s" : ""} TN
                {foreignSelected > 0 && ` + ${foreignSelected} ville${foreignSelected > 1 ? "s" : ""} étrangère${foreignSelected > 1 ? "s" : ""}`}
              </span>
              <span className="text-lg font-bold text-green-700 dark:text-green-300">{totalPrice} DT / mois</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default CoverageSelector;
