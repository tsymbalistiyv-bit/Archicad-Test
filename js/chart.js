// ─── chart.js — Chart.js Radar Diagram ──────────────────────────────────────

let radarChartInstance = null;

export function initRadarChart(canvasId, labels, data) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  if (radarChartInstance) {
    radarChartInstance.destroy();
    radarChartInstance = null;
  }

  radarChartInstance = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Рівень компетенцій (%)',
        data: data,
        backgroundColor: 'rgba(13, 148, 136, 0.12)',
        borderColor: 'rgba(13, 148, 136, 0.8)',
        borderWidth: 2,
        pointBackgroundColor: 'rgba(13, 148, 136, 1)',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: 'rgba(13, 148, 136, 1)',
        pointRadius: 4,
        pointHoverRadius: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: {
            stepSize: 25,
            font: { size: 10, family: 'Inter, sans-serif' },
            color: '#9CA3AF',
            backdropColor: 'transparent',
          },
          grid: {
            color: 'rgba(0, 0, 0, 0.07)',
            lineWidth: 1,
          },
          angleLines: {
            color: 'rgba(0, 0, 0, 0.07)',
            lineWidth: 1,
          },
          pointLabels: {
            font: { size: 11, weight: '600', family: 'Inter, sans-serif' },
            color: '#374151',
          },
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.raw}%`,
          },
          backgroundColor: '#1C1D20',
          titleFont: { size: 12, family: 'Inter, sans-serif' },
          bodyFont: { size: 13, family: 'Inter, sans-serif' },
          padding: 10,
          cornerRadius: 8,
        }
      }
    }
  });

  return radarChartInstance;
}

export function downloadChartPNG(canvasId, filename = 'archicad-skills-radar.png') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  // Create white background version
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  const ctx = exportCanvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  ctx.drawImage(canvas, 0, 0);

  const link = document.createElement('a');
  link.download = filename;
  link.href = exportCanvas.toDataURL('image/png');
  link.click();
}
