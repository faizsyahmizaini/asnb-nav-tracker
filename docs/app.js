const fundSelect = document.getElementById("fundSelect");
const latestNav = document.getElementById("latestNav");
const latestDate = document.getElementById("latestDate");
const emptyState = document.getElementById("emptyState");
const rangeControls = document.getElementById("rangeControls");

let currentSeries = [];
let currentRange = "1Y";

const ctx = document.getElementById("navChart");
let chart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [
      {
        label: "NAV",
        data: [],
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59,130,246,0.2)",
        tension: 0.2,
        fill: true,
      },
    ],
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: { ticks: { maxTicksLimit: 8 } },
      y: { beginAtZero: false },
    },
    plugins: {
      legend: { display: false },
    },
  },
});

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const [header, ...rows] = lines;
  const cols = header.split(",").map((c) => c.trim());
  const idxDate = cols.indexOf("date");
  const idxFund = cols.indexOf("fund");
  const idxNav = cols.indexOf("nav");

  const data = new Map();
  for (const row of rows) {
    const parts = row.split(",");
    if (parts.length < 3) continue;
    const date = parts[idxDate]?.trim();
    const fund = parts[idxFund]?.trim();
    const nav = parseFloat(parts[idxNav]);
    if (!fund || !date || Number.isNaN(nav)) continue;
    if (!data.has(fund)) data.set(fund, []);
    data.get(fund).push({ date, nav });
  }

  for (const series of data.values()) {
    series.sort((a, b) => a.date.localeCompare(b.date));
  }

  return data;
}

async function loadAllData() {
  const res = await fetch("./data/asnb_nav.csv", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load data");
  const text = await res.text();
  return parseCsv(text);
}

function populateFunds(fundNames, archivedFundNames) {
  fundSelect.innerHTML = '<option value="">Select a fund</option>';
  fundNames.forEach((fund) => {
    const opt = document.createElement("option");
    opt.value = fund;
    opt.textContent = FUND_LABELS[fund] || fund;
    fundSelect.appendChild(opt);
  });

  if (archivedFundNames.length > 0) {
    const group = document.createElement("optgroup");
    group.label = "Archived";
    archivedFundNames.forEach((fund) => {
      const opt = document.createElement("option");
      opt.value = fund;
      opt.textContent = FUND_LABELS[fund] || fund;
      group.appendChild(opt);
    });
    fundSelect.appendChild(group);
  }
}

function filterByRange(series, range) {
  if (range === "ALL" || series.length === 0) return series;

  const lastDate = new Date(series[series.length - 1].date);
  let start;

  const weekMap = { "1W": 1, "2W": 2, "3W": 3 };
  const monthMap = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12 };

  if (range === "YTD") {
    start = new Date(lastDate.getFullYear(), 0, 1);
  } else if (range in weekMap) {
    start = new Date(lastDate);
    start.setDate(start.getDate() - weekMap[range] * 7);
  } else {
    start = new Date(lastDate);
    start.setMonth(start.getMonth() - monthMap[range]);
  }

  return series.filter((row) => new Date(row.date) >= start);
}

function renderChart() {
  const filtered = filterByRange(currentSeries, currentRange);

  if (filtered.length === 0) {
    chart.data.labels = [];
    chart.data.datasets[0].data = [];
    chart.update();
    return;
  }

  chart.data.labels = filtered.map((row) => row.date);
  chart.data.datasets[0].data = filtered.map((row) => row.nav);
  chart.update();
}

function setRange(range) {
  currentRange = range;
  [...rangeControls.querySelectorAll(".range-btn")].forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.range === range);
  });
  renderChart();
}

rangeControls.addEventListener("click", (event) => {
  const btn = event.target.closest(".range-btn");
  if (!btn) return;
  setRange(btn.dataset.range);
});

function updateChart(series) {
  currentSeries = series;
  renderChart();

  const last = series[series.length - 1];
  latestNav.textContent = last.nav.toFixed(4);
  latestDate.textContent = last.date;
  emptyState.style.display = "none";
}

function resetChart(message) {
  currentSeries = [];
  chart.data.labels = [];
  chart.data.datasets[0].data = [];
  chart.update();
  latestNav.textContent = "—";
  latestDate.textContent = "—";
  emptyState.textContent = message;
  emptyState.style.display = "block";
}

// Funds no longer offered by ASNB. History is kept in the CSV but the
// fund is hidden from the active fund list.
const ARCHIVED_FUNDS = new Set(["ASN Equity Malaysia"]);

// Shorter display labels for the fund dropdown; the CSV/lookup key stays unchanged.
const FUND_LABELS = { "Amanah Saham Nasional": "ASN" };

// Explicit dropdown order (by fund key). Funds not listed here sort
// alphabetically by their display label after the ones listed here.
const FUND_ORDER = [
  "ASB",
  "ASB 2",
  "ASB 3 Didik",
  "ASM",
  "ASM 2 Wawasan",
  "ASM 3",
  "Amanah Saham Nasional",
  "ASN Equity 2",
  "ASN Equity 3",
  "ASN Equity Global",
  "ASN Equity 5",
  "ASN Imbang 1",
  "ASN Imbang 2",
  "ASN Imbang 3 Global",
  "ASN Sara 1",
  "ASN Sara 2",
  "ASN Sukuk",
];

function fundSortKey(fund) {
  const idx = FUND_ORDER.indexOf(fund);
  if (idx !== -1) return [0, idx, ""];
  return [1, 0, FUND_LABELS[fund] || fund];
}

function sortFunds(fundNames) {
  return [...fundNames].sort((a, b) => {
    const ka = fundSortKey(a);
    const kb = fundSortKey(b);
    if (ka[0] !== kb[0]) return ka[0] - kb[0];
    if (ka[1] !== kb[1]) return ka[1] - kb[1];
    return ka[2].localeCompare(kb[2]);
  });
}

let allData = null;

loadAllData()
  .then((data) => {
    allData = data;
    const allFundNames = Array.from(data.keys());
    const fundNames = sortFunds(allFundNames.filter((fund) => !ARCHIVED_FUNDS.has(fund)));
    const archivedFundNames = sortFunds(allFundNames.filter((fund) => ARCHIVED_FUNDS.has(fund)));
    populateFunds(fundNames, archivedFundNames);
  })
  .catch(() => {
    resetChart("No data yet. Run the scraper.");
  });

fundSelect.addEventListener("change", (event) => {
  if (!allData) return;
  const fund = event.target.value;
  if (!fund) {
    resetChart("Select a fund to view its NAV history.");
    return;
  }
  const series = allData.get(fund) || [];
  if (!series.length) {
    resetChart("No data for this fund yet.");
    return;
  }
  updateChart(series);
});
