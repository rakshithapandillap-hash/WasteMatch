import { useRef, useState } from 'react';
import { Bookmark, Search, SlidersHorizontal, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../api/useAuth';
import { CATEGORIES, CONDITIONS, MODES, UNITS } from './materials';
import {
  MarketFrame,
  MarketPagination,
  MarketState,
  MaterialCard,
} from './MarketComponents';
import useSavedFlags from './useSavedFlags';
import useMarketData from './useMarketData';
import SortControls from './SortControls';

function FilterForm({ params, onApply, onClear, prefix }) {
  const [unit, setUnit] = useState(params.get('unit') || '');
  const [mode, setMode] = useState(params.get('mode') || '');
  const priceEnabled = unit && (!mode || mode === 'sale');
  return (
    <form
      className="wm-market-filters"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(new FormData(event.currentTarget));
      }}
    >
      <label>
        Material category
        <select name="category" defaultValue={params.get('category') || ''}>
          <option value="">All categories</option>
          {CATEGORIES.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </label>
      <label>
        Listing type
        <select
          name="mode"
          value={mode}
          onChange={(event) => setMode(event.target.value)}
        >
          <option value="">All types</option>
          {Object.entries(MODES).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Pickup location
        <input
          name="location"
          placeholder="City or state"
          maxLength={80}
          defaultValue={params.get('location') || ''}
        />
      </label>
      <label>
        Condition
        <select name="condition" defaultValue={params.get('condition') || ''}>
          <option value="">Any condition</option>
          {Object.entries(CONDITIONS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Availability
        <select
          name="availability"
          defaultValue={params.get('availability') || ''}
        >
          <option value="">All available stock</option>
          <option value="limited">Limited stock</option>
        </select>
      </label>
      <label>
        Measurement unit
        <select
          name="unit"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
        >
          <option value="">All units</option>
          {UNITS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <div className="wm-market-fields--pair">
        <label>
          Min. price
          <input
            aria-describedby={`${prefix}-units`}
            name="minPrice"
            type="number"
            min="0"
            step="0.01"
            disabled={!priceEnabled}
            defaultValue={params.get('minPrice') || ''}
          />
        </label>
        <label>
          Max. price
          <input
            aria-describedby={`${prefix}-units`}
            name="maxPrice"
            type="number"
            min="0"
            step="0.01"
            disabled={!priceEnabled}
            defaultValue={params.get('maxPrice') || ''}
          />
        </label>
      </div>
      <label>
        Min. quantity
        <input
          aria-describedby={`${prefix}-units`}
          name="minQuantity"
          type="number"
          min="0"
          step={['Unit', 'Roll'].includes(unit) ? '1' : 'any'}
          disabled={!unit}
          defaultValue={params.get('minQuantity') || ''}
        />
      </label>
      <p className="wm-market-muted" id={`${prefix}-units`}>
        Choose a unit for quantity and sale price comparisons.
      </p>
      <button type="submit" className="wm-market-button">
        Apply filters
      </button>
      <button
        type="button"
        className="wm-market-button wm-market-button--quiet"
        onClick={onClear}
      >
        Clear filters
      </button>
    </form>
  );
}

export default function MarketplacePage() {
  const [urlParams, setParams] = useSearchParams();
  const supported = [
    'q',
    'category',
    'mode',
    'location',
    'condition',
    'availability',
    'unit',
    'minPrice',
    'maxPrice',
    'minQuantity',
    'sort',
    'page',
    'limit',
  ];
  const params = new URLSearchParams(
    [...urlParams].filter(([key]) => supported.includes(key)),
  );
  const drawer = useRef(null);
  const { user } = useAuth();
  const { loading, error, payload, reload } = useMarketData(
    '/materials',
    params,
  );
  const materials = payload?.data || [];
  const saved = useSavedFlags(materials);

  function change(values) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!Object.hasOwn(values, 'page')) next.delete('page');
    setParams(next);
  }

  function apply(form) {
    const updates = {};
    for (const key of [
      'category',
      'mode',
      'location',
      'condition',
      'availability',
      'unit',
      'minPrice',
      'maxPrice',
      'minQuantity',
    ]) {
      updates[key] = form.get(key)?.trim() || '';
    }
    const sort = params.get('sort') || 'newest';
    const priceSort = sort.startsWith('price-');
    const unitSort = priceSort || sort.startsWith('quantity-');
    if (
      (unitSort && !updates.unit) ||
      (priceSort && updates.mode && updates.mode !== 'sale')
    ) {
      updates.sort = 'newest';
    }
    change(updates);
    drawer.current?.close();
  }

  function clear() {
    setParams({});
    drawer.current?.close();
  }

  return (
    <MarketFrame>
      <section className="wm-market-hero">
        <div className="wm-container wm-market-hero__inner">
          <div>
            <p className="wm-market-eyebrow">Circular materials exchange</p>
            <h1>Industrial Material Marketplace</h1>
            <p>
              Discover non-hazardous industrial surplus from businesses approved
              to list on WasteMatch.
            </p>
          </div>
          {user?.role === 'business' && (
            <Link
              className="wm-market-button wm-market-button--lime"
              to="/saved-materials"
            >
              <Bookmark size={17} aria-hidden="true" /> Saved materials
            </Link>
          )}
        </div>
      </section>
      <div className="wm-container wm-market-body">
        <p className="wm-market-notice">
          Listings marked Demo use fictional businesses and illustrative terms
          for project demonstrations.
        </p>
        <form
          className="wm-market-search"
          key={params.get('q') || 'all'}
          onSubmit={(event) => {
            event.preventDefault();
            change({ q: new FormData(event.currentTarget).get('q').trim() });
          }}
        >
          <label className="wm-market-search__field">
            <Search size={20} aria-hidden="true" />
            <span className="wm-market__sr">Search materials</span>
            <input
              name="q"
              placeholder="Search by material, grade or keyword"
              maxLength={100}
              defaultValue={params.get('q') || ''}
            />
          </label>
          <button type="submit" className="wm-market-button">
            Search
          </button>
        </form>
        <nav className="wm-market-categories" aria-label="Material categories">
          {['All materials', ...CATEGORIES].map((label, index) => {
            const category = index ? label : '';
            return (
              <button
                key={label}
                type="button"
                aria-pressed={(params.get('category') || '') === category}
                onClick={() => change({ category })}
              >
                {label}
              </button>
            );
          })}
        </nav>
        <div className="wm-market-layout">
          <aside className="wm-market-sidebar" aria-label="Filters">
            <h2>
              <SlidersHorizontal size={18} aria-hidden="true" /> Filters
            </h2>
            <FilterForm
              key={params.toString()}
              params={params}
              onApply={apply}
              onClear={clear}
              prefix="desktop"
            />
          </aside>
          <section
            aria-label="Marketplace results"
            className="wm-market-results"
          >
            <div className="wm-market-toolbar">
              <p aria-live="polite">
                {loading
                  ? 'Searching…'
                  : payload
                    ? `${payload.pagination.total} ${payload.pagination.total === 1 ? 'material' : 'materials'}`
                    : 'Materials'}
              </p>
              <div className="wm-market-actions">
                <button
                  className="wm-market-button wm-market-button--quiet wm-market-filter-trigger"
                  type="button"
                  onClick={() => drawer.current.showModal()}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" /> Filters
                </button>
                <SortControls
                  key={params.toString()}
                  params={params}
                  onApply={change}
                />
              </div>
            </div>
            {saved.error && (
              <p role="alert" className="wm-market__error-text">
                Saved status unavailable. {saved.error}
              </p>
            )}
            <MarketState
              loading={loading}
              error={error}
              onRetry={reload}
              empty={!materials.length && 'No matching surplus found'}
            >
              {materials.length ? (
                <>
                  <div className="wm-market-card-grid">
                    {materials.map((material) => (
                      <MaterialCard
                        key={material._id}
                        material={material}
                        saved={saved.isSaved(material._id)}
                        saveReady={saved.ready}
                        onSave={(value) => saved.toggle(material._id, value)}
                      />
                    ))}
                  </div>
                  <MarketPagination
                    pagination={payload.pagination}
                    onPage={(page) => change({ page })}
                  />
                </>
              ) : (
                <button
                  type="button"
                  className="wm-market-button wm-market-button--quiet"
                  onClick={clear}
                >
                  Reset marketplace filters
                </button>
              )}
            </MarketState>
            <p className="wm-market-footnote">
              Business approval applies to the supplier profile. Material safety
              information is declared by the supplier.
            </p>
          </section>
        </div>
      </div>
      <dialog
        className="wm-market-dialog wm-market-dialog--drawer"
        ref={drawer}
        aria-labelledby="market-filter-heading"
      >
        <header>
          <h2 id="market-filter-heading">Filter listings</h2>
          <button
            type="button"
            className="wm-market-button wm-market-button--quiet"
            aria-label="Close filters"
            onClick={() => drawer.current.close()}
          >
            <X size={20} />
          </button>
        </header>
        <FilterForm
          key={params.toString()}
          params={params}
          onApply={apply}
          onClear={clear}
          prefix="mobile"
        />
      </dialog>
    </MarketFrame>
  );
}
