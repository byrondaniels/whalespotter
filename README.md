# Whalespotter
A map of the best places and times to see humpback whales from shore in Hawaii.

Live at https://byrondaniels.github.io/whalespotter/. It keeps working without signal, using the last forecast it loaded.

- After changing any page file, bump `VERSION` in `sw.js` or phones keep the old copy.

- Refresh sightings: `scripts/fetch.sh /tmp/whales && node scripts/build.mjs /tmp/whales`
- Re-check the whale score: `node scripts/validate.mjs /tmp/whales`
- Tests: `node --test`

Sightings are mostly licensed non-commercial (CC BY-NC), so keep this personal.
