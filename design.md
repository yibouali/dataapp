# Design document

## Readers

This app is for people who are curious about how their country's average temperature anomalies has been affected since 1940s. They will probably come bearing questions regarding climate change and its consequences.

## Data

This app builds on module 1 (climate). It reads the Our World in Data annual
temperature anomalies file directly from
<https://ourworldindata.org/grapher/annual-temperature-anomalies.csv?v=1&csvType=full&useColumnShortNames=true>
(retrieved 4 December 2026). The file has about 18,300 rows for 213 entities,
1940–2025, and is roughly 520 KB, so DuckDB-WASM reads it in the browser.
The anomaly is in °C relative to the 1991–2020 mean. The data are OWID's
processing of Copernicus ERA5: "Contains modified Copernicus Climate Change
Service information (2026) – with major processing by Our World in Data."
OWID publishes the file under CC BY 4.0, which permits reuse and redistribution
with attribution.

## Interactions

- Country dropdown → filters data to one country
- Starting-year slider (1940–2025) → drops earlier years
- Chart updates: line chart of anomaly (°C) over years, with 0°C reference line

## Path

I chose path 1, web app, because there would be zero installation friction for readers, making it easy for anyone to access without having to download anything external.

## Dependencies

- DuckDB-WASM 1.32.0 — runs SQL on the CSV in the browser
- Observable Plot 0.6.17 — line chart
- pytest — runs the test suite
- pytest-playwright — Playwright fixtures for pytest
- Playwright Chromium (installed in CI) — headless browser the tests drive

## Tests

Playwright tests check that the chart draws, that the country dropdown redraws
it, that the starting-year slider redraws it, that the app reports a choice with
no data, that it reports a failed data request, that the page fits a phone screen,
that the keyboard changes a control, and that the browser console stays clean.

The World 2024 view was checked against the module 1 notebook: reading the same
OWID URL there and querying `entity == 'World' and year == 2024` gives
0.71951944 °C, and the app's tooltip shows the same value.

These tests would not catch a changed CSV schema, a CDN outage after initial
load, a changed OWID baseline, stale upstream data, or old browsers without WASM.

## License

Code is MIT; see `LICENSE`. The OWID temperature file is CC BY 4.0: it may be
used and redistributed with attribution to Our World in Data and Copernicus.
The app displays that attribution and links to the source.

## Accessibility and layout

The controls are native `<select>` and `<input type="range">` elements inside
labels, so they are reachable with Tab and usable with the arrow keys; the
Playwright keyboard test moves the slider. The layout stacks the controls and
keeps the chart inside the viewport at 390 px, which the phone test checks for
horizontal overflow. The chart has one series, so color is not the only cue;
the 0 °C reference line is dashed. Colors follow the browser's light/dark-mode
preference.