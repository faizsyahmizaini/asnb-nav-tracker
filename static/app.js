const fundSelect = document.getElementById("fundSelect");
const latestNav = document.getElementById("latestNav");
const latestDate = document.getElementById("latestDate");
const emptyState = document.getElementById("emptyState");
const rangeControls = document.getElementById("rangeControls");

let fullSeries = [];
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
  const filtered = filterByRange(fullSeries, currentRange);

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

async function loadFund(fund) {
  if (!fund) {
    fullSeries = [];
    renderChart();
    latestNav.textContent = "—";
    latestDate.textContent = "—";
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
    emptyState.textContent = "No data yet. Run the scraper.";
    emptyState.style.display = "block";
    return;
  }

  fullSeries = series;
  renderChart();

  const last = series[series.length - 1];
  latestNav.textContent = last.nav.toFixed(4);
  latestDate.textContent = last.date;
  emptyState.style.display = "none";
}

fundSelect.addEventListener("change", (event) => {
  loadFund(event.target.value);
});
