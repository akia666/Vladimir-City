# Development log

1. Audited an empty Windows workspace and set up Vite, Three.js and TypeScript. Defined a metre-based projection and 256 m cell format.
2. Cached OSM and 64 Terrarium tiles. Prepared a 2 km centre extract first, then expanded to relation 389677 and a 128 m buffer. Checked polygon validity and the 897.69 m landmark baseline.
3. Built the 8 m terrain mesh, roads and paths draped on matching triangles, building batches, special landmarks and instanced vegetation. Checked Golden Gate walk-through, wall contact and jump on local data.
4. Integrated streaming, the Russian UI, day cycle, local traffic and cycling. First Chrome inspection identified an obstructed spawn and excessive sky in flight. Moved the camera and tuned lighting, landmark viewpoints and materials.
5. Moved mesh preparation to a worker and transferred typed arrays. Added regression checks. Production build, all-cell data scan and Chrome suite passed. Validation captures include [the map](validation/map.jpg), [Dormition](validation/dormition.jpg), [Saint Demetrius](validation/demetrius.jpg), [bicycle](validation/bike.jpg) and [night](validation/night.jpg).
6. Recorded the hardware and browser measurements in PERFORMANCE.md and unresolved fidelity limitations in KNOWN_ISSUES.md.
7. Added Poly Haven textures, OSM facade tags, raised bridges and walkable stairways. Added bridge and stair destinations to the map. Earlier benchmarks predate these changes.
8. Added custom Klyazma, Streletsky and Mira crossing meshes, local underpass grading, river reflections, cloud cover, layered trees, versioned data requests and direct view links. Use node scripts/bridges.mjs with APP_URL to test.
9. Added central storefronts, local shop categories, mapped street fixtures, pavement, cycling controls and day/evening views. Added instanced foliage cutouts in near cells. Tested in Chrome on Ryzen 5 7500F and RTX 4060. Run scripts/centre.mjs and scripts/bridges.mjs against the production preview.
10. Added four address-specific entrances, porch heights, sign artwork, map destinations and scripts/shops.mjs. Checked production preview on the same RTX 4060 PC in Chrome.
11. Physical street and facade shaders, HDR illumination, solar direction, H to hide UI, Ultra profile. Checked local 1080p day, dusk and night scenes with scripts/realism.mjs.

12. Checked animated foliage and apartment shader in Chrome on Klyazma, White House and central street day/night views.

13. Added a walkable office lobby, glass balconies, road wear and drainage, and exact brand tag matching. Local Chrome office round trip, stores, High lighting tests and geometry validation passed.

14. Added weather and seasonal controls, wet roads, rain ripples, rain and snow particles, walking bob, vehicle and pedestrian details and user-enabled procedural Web Audio. Verified all quality presets and lobby access in Chrome.

15. Added estimated trolley wires along tagged routes, night floodlighting for heritage buildings, distant crown billboards, hour links, seasonal solar offsets and adaptive render scale.

16. Added an animated city bus, stop view, cabin lighting, fictional region 33 plates, steering and lights, intersection prediction, tire spray and a near-camera skeletal crowd pool. Chrome checks cover loading at the stop, open doors, departure, motion and rainy night.

17. Generated raised walks and kerb paths across 1019 candidate cells using buffered OSM data. Near tiles use individual stones with bevels, contrasting borders, gutter shading and cast shadows. Adjusted ground contact and upgraded material resolution. Run node scripts/curbs.mjs after building to capture four pedestrian views.
