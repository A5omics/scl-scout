---
name: scl-scout
description: Use SCL Scout to find a recent Sentinel-2 L2A scene over one point or field, explain a local cloud threshold miss, or integrate the SCL Scout API.
---

# Screen a Sentinel-2 site

For an integration or demonstration, inspect the [OpenAPI examples](https://scl-scout.9f2rz92f8p.workers.dev/openapi.json), [archived field match](https://scl-scout.9f2rz92f8p.workers.dev/field-ndvi.json) and [archived miss](https://scl-scout.9f2rz92f8p.workers.dev/field-no-match.json). Label those observations historical. They require no key or search.

For a current result, use a site the user has authorized sharing with SCL Scout. Preserve the requested threshold. If the site is ambiguous, clarify its location before spending a search. An HTTP 200 uses one search even on a miss or cache hit. Do not silently repeat a search or lower the threshold.

1. Use a local secret binding named `SCL_KEY`. If missing, direct the user to the [console](https://scl-scout.9f2rz92f8p.workers.dev/console?via=agent) to set it privately. Keep keys out of messages, logs and URLs. A recovery code is never needed. This workflow does not manage accounts or billing.
2. Send one HTTPS POST to `https://scl-scout.9f2rz92f8p.workers.dev/v1/latest` with redirects disabled. Set Content-Type to application/json, Authorization to Bearer followed by the API key and X-SCL-Client to skill-v1. For a square use a numeric JSON object like `{"lat":39.515,"lon":-119.805,"width_m":1000,"min_clear":90}`. Width may be 200, 400 or 1000 m. Default width is 400 m and the default minimum is 90 percent.
3. For a field, replace the point and width with `polygon` containing one GeoJSON Polygon geometry, longitude first. Drop properties and IDs. Use one closed simple ring with 3–32 vertices in a 1.5 km box. Limit the body to 4096 bytes. See [request constraints](https://scl-scout.9f2rz92f8p.workers.dev/docs.md).
4. Report the acquisition UTC, scene ID, qualifying and total pixels, local percentage, requested minimum, catalog and classification links, and returned attribution. Keep the tile cloud percentage separate. If `latest` is null, report no qualifying scene. Label `best` as rejected. An empty `checked` list means no usable candidate was checked. Mention truncation when present.

At most five passes in 21 days are checked. Classes 4, 5 and 6 count as clear at 20 m. Screening cannot verify actual ground conditions. Read X-Quota-Remaining on success. For HTTP 429 check Retry-After and the console. For 400 or 401 correct the input or credentials. On a timeout, check usage before trying again.
