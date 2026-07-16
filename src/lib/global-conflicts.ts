/** Major active conflicts & instability zones — static event overlay (OSIRIS-style). */

export type ConflictSeverity = "war" | "instability" | "threat";

/** OSIRIS-style severity chip text. */
export const SEVERITY_DISPLAY: Record<ConflictSeverity, string> = {
  war: "CRITICAL",
  instability: "HIGH",
  threat: "HIGH",
};

export type GlobalConflict = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  severity: ConflictSeverity;
  region: string;
  summary: string;
};

/** OSIRIS-aligned warning colors (simplifaisoul/osiris). */
export const CONFLICT_COLORS: Record<ConflictSeverity, string> = {
  war: "#FF1744",
  instability: "#FF9500",
  threat: "#FFD500",
};

/** War emblems sit on the country (centroid), not only the front line. */
const WAR_COUNTRY_ANCHORS: Partial<Record<string, { lat: number; lng: number }>> = {
  ukraine: { lat: 49.0, lng: 31.5 },
  gaza: { lat: 31.46, lng: 34.47 },
  lebanon: { lat: 33.89, lng: 35.5 },
  syria: { lat: 34.8, lng: 38.9 },
  yemen: { lat: 15.35, lng: 44.2 },
  sudan: { lat: 15.6, lng: 32.5 },
  drc: { lat: -2.5, lng: 23.5 },
  myanmar: { lat: 21.9, lng: 96.1 },
};

export function conflictMapCoords(c: GlobalConflict): { lat: number; lng: number } {
  if (c.severity === "war") {
    const anchor = WAR_COUNTRY_ANCHORS[c.id];
    if (anchor) return anchor;
  }
  return { lat: c.lat, lng: c.lng };
}

export const GLOBAL_CONFLICTS: GlobalConflict[] = [
  { id: "ukraine", name: "Ukraine War", lat: 48.5, lng: 37.5, severity: "war", region: "Europe", summary: "Full-scale interstate war · eastern & southern fronts" },
  { id: "gaza", name: "Gaza Conflict", lat: 31.4, lng: 34.4, severity: "war", region: "Middle East", summary: "Active hostilities · humanitarian crisis" },
  { id: "lebanon", name: "Lebanon Border", lat: 33.4, lng: 35.5, severity: "war", region: "Middle East", summary: "Cross-border strikes · displacement" },
  { id: "syria", name: "Syria", lat: 35.0, lng: 38.5, severity: "war", region: "Middle East", summary: "Protracted civil conflict · foreign involvement" },
  { id: "yemen", name: "Yemen War", lat: 15.5, lng: 48.0, severity: "war", region: "Middle East", summary: "Coalition conflict · Houthi-controlled north" },
  { id: "sudan", name: "Sudan Civil War", lat: 15.5, lng: 32.5, severity: "war", region: "Africa", summary: "RSF–SAF war · Khartoum & Darfur" },
  { id: "drc", name: "DRC Eastern Conflict", lat: -1.5, lng: 29.0, severity: "war", region: "Africa", summary: "M23 & militia activity · Kivu provinces" },
  { id: "somalia", name: "Somalia", lat: 2.0, lng: 45.3, severity: "instability", region: "Africa", summary: "Al-Shabaab insurgency · federal offensive" },
  { id: "sahel", name: "Sahel Instability", lat: 14.0, lng: -1.5, severity: "instability", region: "Africa", summary: "Jihadist expansion · Mali · Burkina · Niger" },
  { id: "mali", name: "Mali Insurgency", lat: 16.0, lng: -3.0, severity: "instability", region: "Africa", summary: "JNIM · Wagner/Africa Corps presence" },
  { id: "burkina", name: "Burkina Faso", lat: 12.4, lng: -1.5, severity: "instability", region: "Africa", summary: "Armed groups · mass displacement" },
  { id: "niger", name: "Niger Sahel", lat: 17.6, lng: 8.1, severity: "instability", region: "Africa", summary: "Post-coup instability · border militancy" },
  { id: "mozambique", name: "Cabo Delgado", lat: -12.5, lng: 40.5, severity: "instability", region: "Africa", summary: "Islamist insurgency · LNG corridor threat" },
  { id: "car", name: "Central African Rep.", lat: 6.5, lng: 20.9, severity: "instability", region: "Africa", summary: "Armed group violence · Wagner legacy" },
  { id: "south-sudan", name: "South Sudan", lat: 6.8, lng: 31.6, severity: "instability", region: "Africa", summary: "Intercommunal violence · political fractures" },
  { id: "ethiopia", name: "Ethiopia", lat: 11.5, lng: 39.5, severity: "instability", region: "Africa", summary: "Amhara · Oromia tensions · Tigray aftermath" },
  { id: "red-sea", name: "Red Sea Threat", lat: 16.1, lng: 40.8, severity: "threat", region: "Middle East", summary: "Houthi maritime attacks · shipping reroutes" },
  { id: "hormuz-threat", name: "Strait of Hormuz", lat: 26.6, lng: 56.3, severity: "threat", region: "Middle East", summary: "Naval tension · energy corridor risk" },
  { id: "myanmar", name: "Myanmar Civil War", lat: 19.8, lng: 96.2, severity: "war", region: "Asia", summary: "Junta vs resistance · nationwide conflict" },
  { id: "afghanistan", name: "Afghanistan", lat: 34.5, lng: 69.2, severity: "instability", region: "Asia", summary: "Taliban rule · ISKP attacks · rights crackdown" },
  { id: "pakistan", name: "Pakistan Border", lat: 33.7, lng: 73.0, severity: "instability", region: "Asia", summary: "TTP militancy · Afghan border spillover" },
  { id: "kashmir", name: "Kashmir", lat: 34.1, lng: 76.8, severity: "instability", region: "Asia", summary: "India–Pakistan flashpoint · Line of Control" },
  { id: "taiwan", name: "Taiwan Strait", lat: 24.5, lng: 121.0, severity: "threat", region: "Asia", summary: "Cross-strait military pressure · drills" },
  { id: "south-china-sea", name: "South China Sea", lat: 12.0, lng: 114.0, severity: "threat", region: "Asia", summary: "Territorial disputes · naval encounters" },
  { id: "korea", name: "Korean Peninsula", lat: 38.5, lng: 127.0, severity: "threat", region: "Asia", summary: "DPRK missile tests · allied deterrence" },
  { id: "philippines", name: "Mindanao", lat: 7.5, lng: 124.5, severity: "instability", region: "Asia", summary: "Moro & communist insurgencies" },
  { id: "thailand", name: "Southern Thailand", lat: 6.5, lng: 101.3, severity: "instability", region: "Asia", summary: "Separatist insurgency · deep south" },
  { id: "nagorno", name: "Caucasus", lat: 39.8, lng: 46.8, severity: "instability", region: "Eurasia", summary: "Armenia–Azerbaijan tensions · NK aftermath" },
  { id: "russia-insurgency", name: "North Caucasus", lat: 43.0, lng: 45.0, severity: "instability", region: "Eurasia", summary: "Residual militancy · security operations" },
  { id: "colombia", name: "Colombia", lat: 3.5, lng: -74.0, severity: "instability", region: "Latin America", summary: "FARC dissidents · ELN · coca violence" },
  { id: "haiti", name: "Haiti Crisis", lat: 18.5, lng: -72.3, severity: "instability", region: "Latin America", summary: "Gang warfare · state collapse risk" },
  { id: "mexico", name: "Mexico Cartels", lat: 25.7, lng: -100.3, severity: "instability", region: "Latin America", summary: "Organized crime · turf wars" },
  { id: "venezuela", name: "Venezuela", lat: 8.0, lng: -66.0, severity: "instability", region: "Latin America", summary: "Political crisis · Essequibo tension" },
  { id: "iraq", name: "Iraq", lat: 33.3, lng: 44.4, severity: "instability", region: "Middle East", summary: "Militia activity · ISIS remnants" },
  { id: "libya", name: "Libya", lat: 27.0, lng: 17.0, severity: "instability", region: "Africa", summary: "Rival governments · militia competition" },
  { id: "cameroon", name: "Cameroon", lat: 6.0, lng: 10.5, severity: "instability", region: "Africa", summary: "Anglophone crisis · Boko Haram spillover" },
  { id: "nigeria", name: "Nigeria North", lat: 11.5, lng: 13.0, severity: "instability", region: "Africa", summary: "Boko Haram · banditry · farmer-herder" },
  { id: "israel-west-bank", name: "West Bank", lat: 31.9, lng: 35.2, severity: "instability", region: "Middle East", summary: "Settler violence · raids · unrest" },
];

export function conflictsToGeoJson(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: GLOBAL_CONFLICTS.map((c) => ({
      type: "Feature",
      id: c.id,
      properties: {
        id: c.id,
        name: c.name,
        severity: c.severity,
        severityLabel: SEVERITY_DISPLAY[c.severity],
        iconId:
          c.severity === "war"
            ? "warn-war"
            : c.severity === "instability"
              ? "warn-orange"
              : "warn-yellow",
        region: c.region,
        summary: c.summary,
        color: CONFLICT_COLORS[c.severity],
      },
      geometry: {
        type: "Point",
        coordinates: (() => {
          const { lat, lng } = conflictMapCoords(c);
          return [lng, lat];
        })(),
      },
    })),
  };
}
