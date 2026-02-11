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

async function loadFund(fund) {
  if (!fund) {
    chart.data.labels = [];
    chart.data.datasets[0].data = [];
    chart.update();
    latestNav.textContent = "—";
    latestDate.textContent = "—";
    emptyState.style.display = "block";
    return;
  }

  const res = await fetch(`/api/nav?fund=${encodeURIComponent(fund)}`);
  const payload = await res.json();
  const series = payload.series || [];

  if (series.length === 0) {
    chart.data.labels = [];
    chart.data.datasets[0].data = [];
    chart.update();
    latestNav.textContent = "—";
    latestDate.textContent = "—";
    emptyState.textContent = "No data yet. Run the scraper.";
    emptyState.style.display = "block";
    return;
  }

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

fundSelect.addEventListener("change", (event) => {
  loadFund(event.target.value);
});
