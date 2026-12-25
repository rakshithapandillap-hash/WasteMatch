/**
 * Illustrative sample industrial listings used on the landing page until
 * live marketplace discovery endpoints are wired in later phases.
 * Clearly labeled as sample data in the UI and not presented as live DB rows.
 */
export const SAMPLE_FEATURED_LISTINGS = [
  {
    id: 'sample-ss-304',
    title: '304 Stainless Steel Sheet Offcuts',
    category: 'Metals and alloys',
    supplierName: 'Apex Precision Fabrication Pvt. Ltd. (Sample)',
    location: 'Bhosari MIDC, Pune',
    modeLabel: 'Sale or Exchange',
    modeVariant: 'primary',
    profileBadge: 'Reviewed Profile',
    safetyNote: 'Supplier-Declared: Non-Hazardous',
    image: '/images/category-metals-steel.webp',
    imageAlt: 'Stacked 304 stainless steel sheet offcuts on a pallet',
    specs: [
      { label: 'Quantity', value: '4.20 MT' },
      { label: 'Gauge', value: '2.0 mm' },
      { label: 'Rate', value: '₹98,500/MT', highlight: true },
    ],
  },
  {
    id: 'sample-hdpe-regrind',
    title: 'HDPE Injection-Grade Regrind',
    category: 'Plastics and polymers',
    supplierName: 'Kaveri Polymer Mouldings (Sample)',
    location: 'Peenya, Bengaluru',
    modeLabel: 'Sale',
    modeVariant: 'primary',
    profileBadge: 'Reviewed Profile',
    safetyNote: 'Supplier-Declared: Non-Hazardous',
    image: '/images/category-plastics-hdpe.webp',
    imageAlt: 'Sorted HDPE polymer regrind pellets in bulk sacks',
    specs: [
      { label: 'Quantity', value: '2.50 MT' },
      { label: 'Packing', value: '25 kg bags' },
      { label: 'Rate', value: '₹64,000/MT', highlight: true },
    ],
  },
  {
    id: 'sample-euro-pallets',
    title: 'Heat-Treated Euro Pallets',
    category: 'Wood and pallets',
    supplierName: 'Narmada Logistics Hub (Sample)',
    location: 'Sanand GIDC, Ahmedabad',
    modeLabel: 'Exchange or Donation',
    modeVariant: 'secondary',
    profileBadge: 'Reviewed Profile',
    safetyNote: 'Supplier-Declared: Non-Hazardous',
    image: '/images/category-wood-pallets.webp',
    imageAlt: 'Stacked heat-treated Euro wooden pallets in warehouse',
    specs: [
      { label: 'Quantity', value: '180 Units' },
      { label: 'Size', value: '1200×800' },
      { label: 'Rate', value: '₹420/Unit', highlight: true },
    ],
  },
];
