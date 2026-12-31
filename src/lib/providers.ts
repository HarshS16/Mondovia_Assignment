import type { RequestLanguage } from "./requests";
import type { Provider } from "./types";

export type RankedProviders = {
  ranked: Provider[];
  topProviderId: string | null;
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function rankProvidersForRequest(
  providers: Provider[],
  request: { city_area: string; language: RequestLanguage },
): RankedProviders {
  const city = normalize(request.city_area);

  const scored = providers.map((provider) => {
    let score = 0;

    const areaMatch = provider.service_areas.some((area) => {
      const normalizedArea = normalize(area);
      return (
        normalizedArea.length > 0 &&
        (city.includes(normalizedArea) || normalizedArea.includes(city))
      );
    });
    if (areaMatch) score += 2;

    if (provider.languages.includes(request.language)) score += 1;

    return { provider, score };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score || a.provider.name.localeCompare(b.provider.name),
  );

  const top = scored.find((entry) => entry.score > 0);

  return {
    ranked: scored.map((entry) => entry.provider),
    topProviderId: top?.provider.id ?? null,
  };
}
