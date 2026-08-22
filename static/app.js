const fundSelect = document.getElementById("fundSelect");
const latestNav = document.getElementById("latestNav");
const latestDate = document.getElementById("latestDate");
const latestDateLabel = document.getElementById("latestDateLabel");
const emptyState = document.getElementById("emptyState");
const rangeControls = document.getElementById("rangeControls");
const dateModeTabs = document.getElementById("dateModeTabs");
const dateModeNote = document.getElementById("dateModeNote");
const customRange = document.getElementById("customRange");
const customStart = document.getElementById("customStart");
const customEnd = document.getElementById("customEnd");
const customApply = document.getElementById("customApply");
const plLabel = document.getElementById("plLabel");
const plValue = document.getElementById("plValue");

const RANGE_LABELS = {
  "1W": "1W",
  "2W": "2W",
  "3W": "3W",
  "1M": "1M",
  "3M": "3M",
  "6M": "6M",
  "1Y": "1Y",
  YTD: "YTD",
  ALL: "All",
  CUSTOM: "Custom",
};

let fullSeries = [];
let currentRange = "1Y";
let currentDateMode = "publish";
let customStartDate = "";
let customEndDate = "";
let currentFund = "";

// Financial year-end (month, day) per fund, from ASNB's official fund
// fact sheets / product highlights sheets.
const FUND_FYE = {
  ASB: [12, 31],
  "ASB 2": [3, 31],
  "ASB 3 Didik": [6, 30],
  ASM: [3, 31],
  "ASM 2 Wawasan": [8, 31],
  "ASM 3": [9, 30],
  "Amanah Saham Nasional": [12, 31],
  "ASN Equity 2": [6, 30],
  "ASN Equity 3": [3, 31],
  "ASN Equity 5": [9, 30],
  "ASN Equity Global": [12, 31],
  "ASN Equity Malaysia": [6, 30],
  "ASN Imbang 1": [11, 30],
  "ASN Imbang 2": [3, 31],
  "ASN Imbang 3 Global": [12, 31],
  "ASN Sara 1": [3, 31],
  "ASN Sara 2": [9, 30],
  "ASN Sukuk": [6, 30],
};

function formatShortDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

function fyeDatesInRange(fund, startIso, endIso) {
  const fye = FUND_FYE[fund];
  if (!fye) return [];
  const [month, day] = fye;
  const startYear = Number(startIso.slice(0, 4)) - 1;
  const endYear = Number(endIso.slice(0, 4)) + 1;
  const dates = [];
  for (let y = startYear; y <= endYear; y++) {
    const iso = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (iso >= startIso && iso <= endIso) dates.push(iso);
  }
  return dates;
}

const fyeLinePlugin = {
  id: "fyeLines",
  afterDatasetsDraw(chartInstance) {
    const lines = chartInstance.config._fyeLines;
    if (!lines || lines.length === 0) return;

    const { ctx: c, chartArea, scales } = chartInstance;
    const xScale = scales.x;

    c.save();
    lines.forEach(({ index, label }) => {
      const x = xScale.getPixelForValue(index);
      if (x < chartArea.left || x > chartArea.right) return;

      c.strokeStyle = "#94a3b8";
      c.lineWidth = 1;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(x, chartArea.top);
      c.lineTo(x, chartArea.bottom);
      c.stroke();

      c.setLineDash([]);
      c.fillStyle = "#64748b";
      c.font = "11px sans-serif";
      c.textAlign = "center";
      c.fillText(label, x, chartArea.top - 4);
    });
    c.restore();
  },
};

const DATE_MODE_TEXT = {
  publish: {
    label: "Latest Publish Date",
    note: "Dates shown are when each NAV was published (T+2).",
  },
  valuation: {
    label: "Latest Valuation Date",
    note: "Dates shown are the trading day each NAV was valued for (2 business days before publish).",
  },
};

function formatLocalDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function subtractBusinessDays(isoDate, count) {
  const d = new Date(`${isoDate}T00:00:00`);
  let remaining = count;
  while (remaining > 0) {
    d.setDate(d.getDate() - 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) remaining--;
  }
  return formatLocalDate(d);
}

function toDisplayDate(isoDate, mode) {
  return mode === "valuation" ? subtractBusinessDays(isoDate, 2) : isoDate;
}

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatPretty(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  const weekday = WEEKDAY_NAMES[d.getDay()];
  const day = d.getDate();
  const month = MONTH_NAMES[d.getMonth()];
  const year = d.getFullYear();
  return `${weekday}, ${day} ${month} ${year}`;
}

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
    layout: {
      padding: { top: 16 },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: (items) => (items.length ? formatPretty(items[0].label) : ""),
          label: (item) => `NAV: ${item.parsed.y.toFixed(4)}`,
        },
      },
    },
  },
  plugins: [fyeLinePlugin],
});

function filterByRange(series, range) {
  if (series.length === 0) return series;

  if (range === "CUSTOM") {
    if (!customStartDate && !customEndDate) return series;
    return series.filter((row) => {
      if (customStartDate && row.date < customStartDate) return false;
      if (customEndDate && row.date > customEndDate) return false;
      return true;
    });
  }

  if (range === "ALL") return series;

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

function renderPL(filtered) {
  plLabel.textContent = `Change (${RANGE_LABELS[currentRange] || currentRange})`;

  if (filtered.length < 2) {
    plValue.textContent = "—";
    plValue.classList.remove("positive", "negative");
    return;
  }

  const first = filtered[0].nav;
  const last = filtered[filtered.length - 1].nav;
  const diff = last - first;
  const pct = (diff / first) * 100;
  const sign = diff >= 0 ? "+" : "";

  plValue.textContent = `${sign}${diff.toFixed(4)} (${sign}${pct.toFixed(2)}%)`;
  plValue.classList.toggle("positive", diff > 0);
  plValue.classList.toggle("negative", diff < 0);
}

function renderChart() {
  const filtered = filterByRange(fullSeries, currentRange);

  if (filtered.length === 0) {
    chart.data.labels = [];
    chart.data.datasets[0].data = [];
    chart.config._fyeLines = [];
    chart.update();
    renderPL(filtered);
    return;
  }

  chart.data.labels = filtered.map((row) => toDisplayDate(row.date, currentDateMode));
  chart.data.datasets[0].data = filtered.map((row) => row.nav);

  const displayDates = chart.data.labels;
  const fyeDates = fyeDatesInRange(currentFund, displayDates[0], displayDates[displayDates.length - 1]);
  chart.config._fyeLines = fyeDates.map((fyeIso) => {
    let index = displayDates.findIndex((label) => label >= fyeIso);
    if (index === -1) index = displayDates.length - 1;
    return { index, label: `FYE ${formatShortDate(fyeIso)}` };
  });

  chart.update();
  renderPL(filtered);
}

function setRange(range) {
  currentRange = range;
  [...rangeControls.querySelectorAll(".range-btn")].forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.range === range);
  });
  customRange.classList.toggle("visible", range === "CUSTOM");
  renderChart();
}

function setDateMode(mode) {
  currentDateMode = mode;
  [...dateModeTabs.querySelectorAll(".date-mode-btn")].forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });
  dateModeNote.textContent = DATE_MODE_TEXT[mode].note;
  latestDateLabel.textContent = DATE_MODE_TEXT[mode].label;
  renderChart();
  if (fullSeries.length > 0) {
    const last = fullSeries[fullSeries.length - 1];
    latestDate.textContent = formatPretty(toDisplayDate(last.date, currentDateMode));
  }
}

rangeControls.addEventListener("click", (event) => {
  const btn = event.target.closest(".range-btn");
  if (!btn) return;
  setRange(btn.dataset.range);
});

dateModeTabs.addEventListener("click", (event) => {
  const btn = event.target.closest(".date-mode-btn");
  if (!btn) return;
  setDateMode(btn.dataset.mode);
});

customApply.addEventListener("click", () => {
  customStartDate = customStart.value;
  customEndDate = customEnd.value;
  renderChart();
});

async function loadFund(fund) {
  currentFund = fund;
  if (!fund) {
    fullSeries = [];
    renderChart();
    latestNav.textContent = "—";
    latestDate.textContent = "—";
    plValue.textContent = "—";
    plValue.classList.remove("positive", "negative");
    emptyState.style.display = "block";
    return;
  }

  const res = await fetch(`/api/nav?fund=${encodeURIComponent(fund)}`);
  const payload = await res.json();
  const series = payload.series || [];

  if (series.length === 0) {
    fullSeries = [];
    renderChart();
    latestNav.textContent = "—";
    latestDate.textContent = "—";
    plValue.textContent = "—";
    plValue.classList.remove("positive", "negative");
    emptyState.textContent = "No data yet. Run the scraper.";
    emptyState.style.display = "block";
    return;
  }

  fullSeries = series;
  renderChart();

  const last = series[series.length - 1];
  latestNav.textContent = last.nav.toFixed(4);
  latestDate.textContent = formatPretty(toDisplayDate(last.date, currentDateMode));
  emptyState.style.display = "none";
}

fundSelect.addEventListener("change", (event) => {
  loadFund(event.target.value);
});
