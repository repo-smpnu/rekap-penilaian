import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const COLOR_PALETTE = [
  '#3b82f6', '#22c55e', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6',
];

export function createBarChart(canvas, { labels, datasets, title }) {
  return new Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: datasets.map((ds, i) => ({
        label: ds.label,
        data: ds.data,
        backgroundColor: COLOR_PALETTE[i % COLOR_PALETTE.length] + 'cc',
        borderColor: COLOR_PALETTE[i % COLOR_PALETTE.length],
        borderWidth: 1.5,
        borderRadius: 6,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font: { family: 'Inter', size: 12 } } },
        title: title ? { display: true, text: title, font: { family: 'Inter', size: 14, weight: '600' } } : { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: { font: { family: 'Inter', size: 11 } },
        },
        x: {
          grid: { display: false },
          ticks: { font: { family: 'Inter', size: 11 } },
        },
      },
    },
  });
}

export function createLineChart(canvas, { labels, datasets, title }) {
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: datasets.map((ds, i) => ({
        label: ds.label,
        data: ds.data,
        borderColor: COLOR_PALETTE[i % COLOR_PALETTE.length],
        backgroundColor: COLOR_PALETTE[i % COLOR_PALETTE.length] + '22',
        fill: true,
        tension: 0.4,
        pointRadius: 5,
        pointHoverRadius: 7,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font: { family: 'Inter', size: 12 } } },
        title: title ? { display: true, text: title, font: { family: 'Inter', size: 14, weight: '600' } } : { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          max: 100,
          grid: { color: 'rgba(0,0,0,0.05)' },
          ticks: { font: { family: 'Inter', size: 11 } },
        },
        x: {
          grid: { display: false },
          ticks: { font: { family: 'Inter', size: 11 } },
        },
      },
    },
  });
}

export function createDoughnutChart(canvas, { labels, data, title }) {
  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: COLOR_PALETTE.slice(0, labels.length).map(c => c + 'dd'),
        borderColor: 'white',
        borderWidth: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'right', labels: { font: { family: 'Inter', size: 12 }, padding: 16 } },
        title: title ? { display: true, text: title, font: { family: 'Inter', size: 14, weight: '600' } } : { display: false },
      },
    },
  });
}
