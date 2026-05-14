import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const AGENT_CONFIG = [
  { id: 'ceo',    name: 'CEO',    color: '#00d97e' },
  { id: 'cmo',    name: 'CMO',    color: '#4d9fff' },
  { id: 'cto',    name: 'CTO',    color: '#ffaa00' },
  { id: 'critic', name: 'Critic', color: '#ff4d7d' },
];

function trendArrow(history, agentId) {
  if (history.length < 2) return '·';
  const last  = history[history.length - 1]?.[agentId]?.score ?? 5;
  const prev  = history[history.length - 2]?.[agentId]?.score ?? 5;
  if (last > prev) return '↑';
  if (last < prev) return '↓';
  return '·';
}

export function MoodTimeline({ moodHistory, isReadOnly = false }) {
  if (!moodHistory || moodHistory.length < 2) return null;

  const labels = moodHistory.map((_, i) => `R${i + 1}`);

  const datasets = AGENT_CONFIG.map((a) => ({
    label:           a.name,
    data:            moodHistory.map((snap) => snap[a.id]?.score ?? 5),
    borderColor:     a.color,
    backgroundColor: a.color,
    tension:         0.3,
    pointRadius:     4,
    pointHoverRadius:6,
    borderWidth:     2,
    fill:            false,
  }));

  const options = {
    responsive:          true,
    maintainAspectRatio: false,
    animation:           isReadOnly ? false : { duration: 800 },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(255,255,255,0.3)', font: { family: 'JetBrains Mono, monospace', size: 10 } },
        border: { color: 'rgba(255,255,255,0.08)' },
      },
      y: {
        min:  1,
        max:  10,
        ticks: {
          stepSize: 1,
          color: 'rgba(255,255,255,0.3)',
          font: { family: 'JetBrains Mono, monospace', size: 10 },
        },
        grid:   { color: '#1f1f1f' },
        border: { color: 'rgba(255,255,255,0.08)' },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#1a1a1a',
        borderColor:     'rgba(255,255,255,0.08)',
        borderWidth:     1,
        titleColor:      'rgba(255,255,255,0.85)',
        bodyColor:       'rgba(255,255,255,0.6)',
        callbacks: {
          label(ctx) {
            const snap  = moodHistory[ctx.dataIndex];
            const id    = AGENT_CONFIG[ctx.datasetIndex]?.id;
            const label = snap?.[id]?.label ?? '';
            return ` ${ctx.dataset.label}: ${ctx.parsed.y}/10 · ${label}`;
          },
        },
      },
    },
  };

  const lastSnap = moodHistory[moodHistory.length - 1];

  return (
    <div className="mood-timeline">
      <div className="mood-timeline-header">
        <span className="mood-timeline-label">MOOD TRAJECTORY</span>
        <div className="mood-timeline-legend">
          {AGENT_CONFIG.map((a) => {
            const score = lastSnap?.[a.id]?.score ?? 5;
            const label = lastSnap?.[a.id]?.label ?? '';
            const arrow = trendArrow(moodHistory, a.id);
            return (
              <span key={a.id} className="mood-legend-pill" style={{ '--pill-color': a.color }}>
                <span className="mood-legend-dot" />
                {a.name}
                <span className="mood-legend-score">{score}</span>
                <span className="mood-legend-arrow">{arrow}</span>
                <span className="mood-legend-label">{label}</span>
              </span>
            );
          })}
        </div>
      </div>
      <div className="mood-chart-wrap">
        <Line data={{ labels, datasets }} options={options} />
      </div>
    </div>
  );
}
