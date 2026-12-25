import { useState } from 'react';
import { UNITS } from './materials';

const options = [
  ['newest', 'Newest first'],
  ['oldest', 'Oldest first'],
  ['price-asc', 'Price: low to high'],
  ['price-desc', 'Price: high to low'],
  ['quantity-asc', 'Quantity: low to high'],
  ['quantity-desc', 'Quantity: high to low'],
  ['updated', 'Recently updated'],
];

export default function SortControls({ params, onApply }) {
  const [sort, setSort] = useState(params.get('sort') || 'newest');
  const [unit, setUnit] = useState(params.get('unit') || '');
  const price = sort.startsWith('price-');
  const comparesUnits = price || sort.startsWith('quantity-');
  const guidance = price
    ? 'Choose one unit. Price sorting shows sale listings only, even if another listing type is selected.'
    : 'Choose one unit to compare available quantities.';

  function apply(event) {
    event.preventDefault();
    if (comparesUnits && !unit) return;
    onApply({
      sort,
      ...(comparesUnits && { unit }),
      ...(price && { mode: 'sale' }),
    });
  }

  return (
    <form className="wm-market-sort-form" onSubmit={apply}>
      <div className="wm-market-sort-fields">
        <label className="wm-market-sort">
          Sort by
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            {options.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {comparesUnits && (
          <label className="wm-market-sort">
            Compare unit
            <select
              value={unit}
              required
              aria-describedby="wm-sort-guidance"
              onChange={(event) => setUnit(event.target.value)}
            >
              <option value="">Choose a unit</option>
              {UNITS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="submit"
          className="wm-market-button wm-market-button--quiet"
        >
          Apply sort
        </button>
      </div>
      {comparesUnits && (
        <p id="wm-sort-guidance" className="wm-market-muted">
          {guidance}
        </p>
      )}
    </form>
  );
}
