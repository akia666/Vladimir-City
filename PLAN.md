# Delivery sequence
1. Inspect runtime and bootstrap Vite and Three.js.
2. Cache public OSM and elevation, convert to local metric data and validate the centre.
3. Build terrain, urban geometry and collision controls.
4. Stream city cells with a worker, LOD and bounded resources.
5. Connect Russian navigation, map, settings and simulation.
6. Verify in Chrome, record coverage, measurements and remaining work.
