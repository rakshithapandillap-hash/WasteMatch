import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MODES, STATUS } from '../marketplace/materials';

const colors = ['#247a52', '#91bf65', '#536259'];
const shortCategories = [
  'Metals',
  'Plastics',
  'Wood',
  'Paper',
  'Textiles',
  'Other',
];
const monthFormat = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  timeZone: 'UTC',
});

function Panel({ title, rows, children, empty = 'No listings to chart yet.' }) {
  return (
    <section className="wm-dashboard-panel">
      <h2>{title}</h2>
      {rows.some(({ count }) => count) ? (
        <>
          {children}
          <details className="wm-chart-data">
            <summary>Chart data</summary>
            <dl>
              {rows.map(({ label, count }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      ) : (
        <p className="wm-dashboard-muted">{empty}</p>
      )}
    </section>
  );
}

function ChartFrame({ children }) {
  return (
    <div className="wm-chart-area">
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        initialDimension={{ width: 320, height: 180 }}
      >
        {children}
      </ResponsiveContainer>
    </div>
  );
}

export default function DashboardCharts({ data }) {
  const categories = data.categories.map(({ key, count }, i) => ({
    label: key,
    short: shortCategories[i],
    count,
  }));
  const types = data.types.map(({ key, count }) => ({
    label: MODES[key],
    count,
  }));
  const statuses = data.statuses.map(({ key, count }) => ({
    label: STATUS[key],
    count,
  }));
  const months = data.timeline.map(({ key, count }) => ({
    label: key,
    short: monthFormat.format(new Date(key + '-01T00:00:00Z')),
    count,
  }));
  const tooltipLabel = (_, entries) => entries[0]?.payload?.label || '';
  const margin = { top: 12, right: 10, bottom: 0, left: -20 };
  return (
    <div className="wm-dashboard-charts">
      <Panel title="Material categories" rows={categories}>
        <ChartFrame>
          <BarChart data={categories} margin={margin}>
            <CartesianGrid vertical={false} stroke="#dce5db" />
            <XAxis dataKey="short" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip labelFormatter={tooltipLabel} />
            <Bar
              dataKey="count"
              name="Listings"
              fill={colors[0]}
              radius={[5, 5, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ChartFrame>
      </Panel>
      <Panel title="Listing types" rows={types}>
        <ChartFrame>
          <PieChart>
            <Pie
              data={types}
              dataKey="count"
              nameKey="label"
              innerRadius="55%"
              outerRadius="84%"
              isAnimationActive={false}
            >
              {types.map(({ label }, i) => (
                <Cell key={label} fill={colors[i]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ChartFrame>
        <ul className="wm-chart-legend">
          {types.map(({ label, count }, i) => (
            <li key={label}>
              <span style={{ background: colors[i] }} aria-hidden="true" />
              {label} <strong>{count}</strong>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel
        title="Listing creation activity"
        rows={months}
        empty="No listings created in the past six calendar months."
      >
        <p className="wm-dashboard-muted">Six calendar months · UTC</p>
        <ChartFrame>
          <LineChart data={months} margin={margin}>
            <CartesianGrid vertical={false} stroke="#dce5db" />
            <XAxis dataKey="short" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip labelFormatter={tooltipLabel} />
            <Line
              dataKey="count"
              name="Listings created"
              stroke={colors[0]}
              strokeWidth={2}
              isAnimationActive={false}
            />
          </LineChart>
        </ChartFrame>
      </Panel>
      <Panel title="Inventory status" rows={statuses}>
        <ul className="wm-dashboard-statuses">
          {statuses
            .filter(({ count }) => count)
            .map(({ label, count }) => (
              <li key={label}>
                <div>
                  <span>{label}</span>
                  <strong>{count}</strong>
                </div>
                <meter
                  aria-label={label + ' listings'}
                  title={count + ' listings'}
                  value={count}
                  max={data.counts.total}
                >
                  {count}
                </meter>
              </li>
            ))}
        </ul>
      </Panel>
    </div>
  );
}
