/** Ports and chokepoints Hyperion can fly to. Coordinates are harbour or strait centres. */

export type PlaceKind = "port" | "chokepoint";

export type Place = {
  id: string;
  name: string;
  kind: PlaceKind;
  area: string;
  lat: number;
  lon: number;
  zoom: number;
};

export const CHOKEPOINTS: Place[] = [
  { id: "hormuz", name: "Strait of Hormuz", kind: "chokepoint", area: "Gulf", lat: 26.57, lon: 56.25, zoom: 7 },
  { id: "suez", name: "Suez Canal", kind: "chokepoint", area: "Egypt", lat: 30.45, lon: 32.35, zoom: 8 },
  { id: "bab-el-mandeb", name: "Bab-el-Mandeb", kind: "chokepoint", area: "Red Sea", lat: 12.58, lon: 43.33, zoom: 7 },
  { id: "malacca", name: "Malacca and Singapore Straits", kind: "chokepoint", area: "Asia", lat: 2.5, lon: 101.8, zoom: 7 },
  { id: "panama", name: "Panama Canal", kind: "chokepoint", area: "Americas", lat: 9.08, lon: -79.68, zoom: 8 },
  { id: "bosphorus", name: "Bosphorus", kind: "chokepoint", area: "Turkey", lat: 41.12, lon: 29.07, zoom: 9 },
  { id: "gibraltar", name: "Gibraltar", kind: "chokepoint", area: "Spain", lat: 35.96, lon: -5.5, zoom: 8 },
  { id: "dover", name: "Dover Strait", kind: "chokepoint", area: "UK", lat: 51.03, lon: 1.45, zoom: 8 },
  { id: "taiwan", name: "Taiwan Strait", kind: "chokepoint", area: "Taiwan", lat: 24.0, lon: 119.5, zoom: 6 },
  { id: "danish", name: "Danish Straits", kind: "chokepoint", area: "Denmark", lat: 55.7, lon: 12.7, zoom: 7 },
  { id: "lombok", name: "Lombok Strait", kind: "chokepoint", area: "Indonesia", lat: -8.5, lon: 115.7, zoom: 8 },
  { id: "cape", name: "Cape of Good Hope", kind: "chokepoint", area: "South Africa", lat: -34.36, lon: 18.47, zoom: 7 },
];

export const PORTS: Place[] = [
  { id: "singapore", name: "Singapore", kind: "port", area: "Singapore", lat: 1.26, lon: 103.84, zoom: 10 },
  { id: "shanghai", name: "Shanghai", kind: "port", area: "China", lat: 31.23, lon: 121.5, zoom: 10 },
  { id: "ningbo", name: "Ningbo", kind: "port", area: "China", lat: 29.87, lon: 121.55, zoom: 10 },
  { id: "rotterdam", name: "Rotterdam", kind: "port", area: "Netherlands", lat: 51.95, lon: 4.14, zoom: 10 },
  { id: "antwerp", name: "Antwerp", kind: "port", area: "Belgium", lat: 51.26, lon: 4.4, zoom: 10 },
  { id: "hamburg", name: "Hamburg", kind: "port", area: "Germany", lat: 53.54, lon: 9.97, zoom: 10 },
  { id: "los-angeles", name: "Los Angeles", kind: "port", area: "USA", lat: 33.73, lon: -118.26, zoom: 10 },
  { id: "long-beach", name: "Long Beach", kind: "port", area: "USA", lat: 33.75, lon: -118.19, zoom: 10 },
  { id: "jebel-ali", name: "Jebel Ali", kind: "port", area: "UAE", lat: 25.01, lon: 55.06, zoom: 10 },
  { id: "busan", name: "Busan", kind: "port", area: "South Korea", lat: 35.1, lon: 129.04, zoom: 10 },
  { id: "piraeus", name: "Piraeus", kind: "port", area: "Greece", lat: 37.94, lon: 23.64, zoom: 10 },
  { id: "durres", name: "Durres", kind: "port", area: "Albania", lat: 41.31, lon: 19.45, zoom: 11 },
  { id: "hong-kong", name: "Hong Kong", kind: "port", area: "China", lat: 22.3, lon: 114.17, zoom: 10 },
  { id: "shenzhen", name: "Shenzhen", kind: "port", area: "China", lat: 22.48, lon: 113.9, zoom: 10 },
  { id: "qingdao", name: "Qingdao", kind: "port", area: "China", lat: 36.07, lon: 120.32, zoom: 10 },
  { id: "guangzhou", name: "Guangzhou", kind: "port", area: "China", lat: 23.08, lon: 113.43, zoom: 10 },
  { id: "port-klang", name: "Port Klang", kind: "port", area: "Malaysia", lat: 3.0, lon: 101.4, zoom: 10 },
  { id: "new-york", name: "New York", kind: "port", area: "USA", lat: 40.67, lon: -74.04, zoom: 10 },
  { id: "santos", name: "Santos", kind: "port", area: "Brazil", lat: -23.98, lon: -46.3, zoom: 10 },
  { id: "felixstowe", name: "Felixstowe", kind: "port", area: "UK", lat: 51.95, lon: 1.31, zoom: 10 },
];

export const PLACES: Place[] = [...CHOKEPOINTS, ...PORTS];

export function searchPlaces(query: string): Place[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return PLACES;
  return PLACES.filter((place) => place.name.toLowerCase().includes(needle) || place.id.includes(needle));
}
