// Libraries load from a CDN at fixed versions, so the app keeps working when a library changes.
import * as duckdb from "https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/+esm";
import * as Plot from "https://cdn.jsdelivr.net/npm/@observablehq/plot@0.6.17/+esm";

const DATA_URL = "https://ourworldindata.org/grapher/annual-temperature-anomalies.csv?v=1&csvType=full&useColumnShortNames=true";

const country = document.querySelector("#country");
const start = document.querySelector("#start");
const startLabel = document.querySelector("#start-label");
const chart = document.querySelector("#chart");
const caption = document.querySelector("#caption");

let con;

async function query(sql) {
  const result = await con.query(sql);
  return result.toArray().map((row) => row.toJSON());
}

// Show a message in place of the chart: while loading, when a choice has no data, or when
// something fails. Never fill the gap with made-up numbers.
function message(text, { alert = false } = {}) {
  const p = document.createElement("p");
  p.id = "status";
  p.textContent = text;
  if (alert) p.setAttribute("role", "alert");
  chart.replaceChildren(p);
}

// Start DuckDB in a background worker, the same database we used from ibis in Python, and
// read the file once.
async function load() {
  const bundle = await duckdb.selectBundle(duckdb.getJsDelivrBundles());
  const workerUrl = URL.createObjectURL(
    new Blob([`importScripts("${bundle.mainWorker}");`], { type: "text/javascript" })
  );
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), new Worker(workerUrl));
  await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
  con = await db.connect();

  // Load temperature anomalies: entity (country), year, annual_temperature_anomaly
  await con.query(`
    CREATE TABLE temps AS
SELECT entity AS country, year::INTEGER AS year, temperature_anomaly AS anomaly
    FROM read_csv('${DATA_URL}')
WHERE temperature_anomaly IS NOT NULL  `);

  const countries = await query("SELECT DISTINCT country FROM temps ORDER BY country");
  country.replaceChildren(...countries.map((row) => new Option(row.country, row.country)));
  country.value = "World";
}

// Each time a control changes, query the data again and redraw the chart.
async function update() {
  startLabel.value = start.value;
  const name = country.value.replaceAll("'", "''");
  const rows = await query(`
    SELECT year, anomaly AS value
    FROM temps
    WHERE country = '${name}' AND year >= ${start.value} AND anomaly IS NOT NULL
    ORDER BY year
  `);

  if (rows.length === 0) {
    message(`There are no temperature anomaly data for ${country.value} from ${start.value} onward.`);
    caption.textContent = "Try another country or first year.";
    return;
  }

  chart.replaceChildren(
    Plot.plot({
      width: chart.clientWidth,
      height: 360,
      marginLeft: 60,
      x: { label: "Year", tickFormat: "d" },
      y: { label: "Temperature anomaly (°C)", grid: true },
      marks: [
        Plot.ruleY([0], { stroke: "currentColor", strokeOpacity: 0.3, strokeDasharray: "4 4" }),
        Plot.lineY(rows, { x: "year", y: "value", tip: true, stroke: "steelblue" }),
      ],
    })
  );
  caption.textContent = `Annual temperature anomaly for ${country.value} from ${start.value} onward, relative to the 1991–2020 average.`;
}

try {
  await load();
} catch (error) {
  message(
    `The data could not be loaded (${error.message}). Check your connection and reload the page.`,
    { alert: true }
  );
  throw error;
}

document.querySelector("#controls").addEventListener("input", update);

// Redraw at the new width once the reader stops resizing the window.
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(update, 200);
});

await update();