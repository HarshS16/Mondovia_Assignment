import { describe, expect, it } from "vitest";

import { rankProvidersForRequest } from "./providers";
import type { Provider } from "./types";

function provider(overrides: Partial<Provider>): Provider {
  return {
    id: "p1",
    name: "Provider",
    phone: null,
    service_areas: [],
    languages: ["English"],
    is_active: true,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

describe("rankProvidersForRequest", () => {
  it("ranks a provider with matching area and language first", () => {
    const areaAndLang = provider({
      id: "a",
      name: "Area Lang",
      service_areas: ["Andheri"],
      languages: ["Hindi"],
    });
    const areaOnly = provider({
      id: "b",
      name: "Area Only",
      service_areas: ["Andheri"],
      languages: ["English"],
    });
    const langOnly = provider({
      id: "c",
      name: "Lang Only",
      service_areas: ["Powai"],
      languages: ["Hindi"],
    });

    const { ranked, topProviderId } = rankProvidersForRequest(
      [langOnly, areaOnly, areaAndLang],
      { city_area: "Andheri West", language: "Hindi" },
    );

    expect(ranked.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(topProviderId).toBe("a");
  });

  it("matches areas case-insensitively and partially", () => {
    const { topProviderId } = rankProvidersForRequest(
      [provider({ id: "x", service_areas: ["Whitefield"] })],
      { city_area: "whitefield main road", language: "English" },
    );

    expect(topProviderId).toBe("x");
  });

  it("returns no suggestion when nothing matches", () => {
    const { ranked, topProviderId } = rankProvidersForRequest(
      [provider({ id: "x", service_areas: ["Powai"], languages: ["Hindi"] })],
      { city_area: "Andheri", language: "English" },
    );

    expect(ranked).toHaveLength(1);
    expect(topProviderId).toBeNull();
  });
});
