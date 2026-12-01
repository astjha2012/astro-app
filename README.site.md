# Your chart

The built site of a Vedic astrology app: a birth in, the Rasi chart out, then Navamsa, Dasamsa,
Gochar, a reading for each graha, share cards and the Vimshottari dasha. Everything is computed in
the browser; birth details stay on the phone.

This repository holds only the build. The source, the design system and the engine live in a private
repository and are published here with `tools/deploy_site.sh`.

- Positions: Swiss Ephemeris 2.10.03 compiled to WebAssembly (`vendor/`, from the `@swisseph/browser`
  package), Moshier model, Lahiri ayanamsa, whole-sign houses, true node. The Swiss Ephemeris is
  licensed under the AGPL-3.0 (see `vendor/LICENSE-swisseph.txt`); Astrodienst also offers a
  professional licence.
- Saved charts: 74 public figures from the Astro-Databank, Rodden AA or A.
- Places: `places.js` holds 18,133 cities from GeoNames (https://www.geonames.org, CC BY 4.0),
  every Indian place from 5,000 people, the neighbours from 20,000, the world from 50,000.
- Type: Anek Latin and Anek Devanagari from Google Fonts.
