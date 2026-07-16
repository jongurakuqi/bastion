// Numbeo cost-of-living indices for Stellar country dossiers.
// Docs: https://www.numbeo.com/api/doc.jsp — GET /api/country_indices

export type NumbeoCostOfLiving = {
  countryName: string | null;
  costOfLivingIndex: number | null;
  rentIndex: number | null;
  groceriesIndex: number | null;
  restaurantPriceIndex: number | null;
  localPurchasingPowerIndex: number | null;
  cpiIndex: number | null;
  available: boolean;
  source: "Numbeo";
  reason?: string;
};

type NumbeoResponse = {
  name?: string;
  cpi_index?: number;
  rent_index?: number;
  groceries_index?: number;
  restaurant_price_index?: number;
  purchasing_power_incl_rent_index?: number;
  cpi_and_rent_index?: number;
};

export function numbeoConfigured(): boolean {
  return Boolean(process.env.NUMBEO_API_KEY?.trim());
}

export async function getNumbeoCostOfLiving(
  iso3: string,
  countryName: string
): Promise<NumbeoCostOfLiving> {
  const base: NumbeoCostOfLiving = {
    countryName: null,
    costOfLivingIndex: null,
    rentIndex: null,
    groceriesIndex: null,
    restaurantPriceIndex: null,
    localPurchasingPowerIndex: null,
    cpiIndex: null,
    available: false,
    source: "Numbeo",
  };

  const apiKey = process.env.NUMBEO_API_KEY?.trim();
  if (!apiKey) {
    return { ...base, reason: "NUMBEO_API_KEY not configured" };
  }

  const tryCountry = async (country: string) => {
    const url = `https://www.numbeo.com/api/country_indices?api_key=${encodeURIComponent(apiKey)}&country=${encodeURIComponent(country)}`;
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return (await res.json()) as NumbeoResponse;
  };

  try {
    let json = await tryCountry(iso3);
    if (!json?.name) json = await tryCountry(countryName);
    if (!json?.name) return { ...base, reason: "No Numbeo data for this country" };

    return {
      countryName: json.name ?? countryName,
      costOfLivingIndex: json.cpi_and_rent_index ?? json.cpi_index ?? null,
      rentIndex: json.rent_index ?? null,
      groceriesIndex: json.groceries_index ?? null,
      restaurantPriceIndex: json.restaurant_price_index ?? null,
      localPurchasingPowerIndex: json.purchasing_power_incl_rent_index ?? null,
      cpiIndex: json.cpi_index ?? null,
      available: true,
      source: "Numbeo",
    };
  } catch {
    return { ...base, reason: "Numbeo request failed" };
  }
}
