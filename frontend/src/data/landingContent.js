/**
 * Structured content for the WasteMatch landing page sections.
 */

export const MATERIAL_CATEGORIES = [
  {
    id: 'metals-alloys',
    title: 'Metals and alloys',
    description:
      'Stainless steel offcuts, aluminum extrusions, copper coils, and stamped blanks.',
    image: '/images/category-metals-steel.webp',
    imageAlt: 'Stacked stainless steel sheet offcuts',
  },
  {
    id: 'plastics-polymers',
    title: 'Plastics and polymers',
    description:
      'Post-industrial HDPE, PP, and ABS regrind pellets, sprues, and clean film rolls.',
    image: '/images/category-plastics-hdpe.webp',
    imageAlt: 'Sorted HDPE polymer regrind pellets in bulk sacks',
  },
  {
    id: 'wood-pallets',
    title: 'Wood and pallets',
    description:
      'Heat-treated Euro pallets, timber crates, plywood offcuts, and clean sawdust.',
    image: '/images/category-wood-pallets.webp',
    imageAlt: 'Stacked heat-treated wooden Euro pallets',
  },
  {
    id: 'paper-cardboard',
    title: 'Paper and cardboard',
    description:
      'Baled corrugated boxes, kraft paper end-rolls, and unused carton blanks.',
    image: '/images/category-paper-cardboard.webp',
    imageAlt: 'Baled corrugated kraft cardboard in warehouse',
  },
  {
    id: 'textiles',
    title: 'Textiles',
    description:
      'Surplus cotton bolts, technical canvas rolls, and sorted garment-factory trim.',
    image: '/images/category-textiles-fabric.webp',
    imageAlt: 'Rolled surplus cotton and canvas fabric bolts',
  },
  {
    id: 'other-safe-materials',
    title: 'Other safe materials',
    description:
      'Tempered glass panels, ceramic tiles, rubber gaskets, and surplus packaging.',
    image: '/images/category-other-glass.webp',
    imageAlt: 'Tempered glass panels and ceramic sheets on A-frame racks',
  },
];

export const WORKFLOW_STEPS = [
  {
    number: '01',
    icon: 'postAdd',
    title: 'List surplus or post a requirement',
    description:
      'Publish material grade, quantity, location, and non-hazardous declaration—or post what your facility needs to source.',
  },
  {
    number: '02',
    icon: 'search',
    title: 'Discover compatible materials',
    description:
      'Filter by material category, unit volume, transaction mode (sale, exchange, or donation), and industrial region.',
  },
  {
    number: '03',
    icon: 'quote',
    title: 'Request and negotiate quotations',
    description:
      'Exchange structured price or barter offers directly with the counterparty before reserving inventory.',
  },
  {
    number: '04',
    icon: 'shipping',
    title: 'Confirm the exchange and arrange pickup',
    description:
      'Lock inventory, coordinate loading dock windows, and track handover completion in one place.',
  },
];

export const LIFECYCLE_STAGES = [
  {
    stage: 'STAGE 01',
    title: 'Surplus Identified',
    detail: 'Clean production offcuts & excess stock',
  },
  {
    stage: 'STAGE 02',
    title: 'Matched',
    detail: 'Paired with active buyer requirements',
  },
  {
    stage: 'STAGE 03',
    title: 'Transferred',
    detail: 'Sold, exchanged, or donated',
  },
  {
    stage: 'STAGE 04',
    title: 'Rebuilt',
    detail: 'Returned to active manufacturing',
  },
];

export const FAQ_ITEMS = [
  {
    id: 'who-can-use',
    question: 'Who can use WasteMatch?',
    answer:
      'Manufacturers, industrial SMEs, workshops, material suppliers, and registered recyclers can use a single business account to supply surplus, source inputs, or do both.',
  },
  {
    id: 'permitted-materials',
    question: 'Which materials are permitted?',
    answer:
      'Only safe, reusable, non-hazardous industrial materials—such as metals, sorted polymers, timber pallets, paper, textiles, and clean glass or ceramic stock. Hazardous industrial waste is not permitted.',
  },
  {
    id: 'quotations-flow',
    question: 'How do quotations work?',
    answer:
      'Buyers submit a quotation request for a specific volume. Suppliers can accept or counter-offer before confirming a transaction. Requesting a quotation does not automatically reserve inventory.',
  },
  {
    id: 'pickup-scheduling',
    question: 'How are pickups arranged?',
    answer:
      'Once an exchange is confirmed and stock is reserved, both businesses coordinate a pickup date, loading dock window, and vehicle details through the transaction schedule.',
  },
  {
    id: 'business-reviews',
    question: 'How are business profiles reviewed?',
    answer:
      'WasteMatch administrators review submitted business profile details (pending, approved, changes requested, or rejected). Administrative review does not constitute government certification, GST verification, or independent material safety testing.',
  },
  {
    id: 'donations',
    question: 'Can businesses donate materials?',
    answer:
      'Yes. Suppliers can list usable surplus under the donation mode with no monetary price required so community workshops, training centres, or recyclers can recover the material.',
  },
];
