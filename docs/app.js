const fundSelect = document.getElementById("fundSelect");
const latestNav = document.getElementById("latestNav");
const latestDate = document.getElementById("latestDate");
const emptyState = document.getElementById("emptyState");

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

function populateFunds(fundNames) {
  fundSelect.innerHTML = '<option value="">Select a fund</option>';
  fundNames.forEach((fund) => {
    const opt = document.createElement("option");
    opt.value = fund;
    opt.textContent = fund;
    fundSelect.appendChild(opt);
  });
}

function updateChart(series) {
  const labels = series.map((row) => row.date);
  const values = series.map((row) => row.nav);
  chart.data.labels = labels;
  chart.data.datasets[0].data = values;
  chart.update();

  const last = series[series.length - 1];
  latestNav.textContent = last.nav.toFixed(4);
  latestDate.textContent = last.date;
  emptyState.style.display = "none";
}

function resetChart(message) {
  chart.data.labels = [];
  chart.data.datasets[0].data = [];
  chart.update();
  latestNav.textContent = "—";
  latestDate.textContent = "—";
  emptyState.textContent = message;
  emptyState.style.display = "block";
}

let allData = null;

loadAllData()
  .then((data) => {
    allData = data;
    const fundNames = Array.from(data.keys()).sort();
    populateFunds(fundNames);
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
