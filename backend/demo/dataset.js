const { MATERIAL_CATEGORIES } = require('../config/constants');

const LOCATIONS = [
  ['Hyderabad', 'Telangana', 'Cherlapally industrial area'],
  ['Patancheru', 'Telangana', 'Patancheru industrial estate'],
  ['Jeedimetla', 'Telangana', 'Jeedimetla industrial area'],
  ['Balanagar', 'Telangana', 'Balanagar industrial estate'],
  ['Pune', 'Maharashtra', 'Pimpri-Chinchwad industrial area'],
  ['Bengaluru', 'Karnataka', 'Peenya industrial area'],
  ['Chennai', 'Tamil Nadu', 'Ambattur industrial estate'],
  ['Surat', 'Gujarat', 'Sachin industrial area'],
  ['Ahmedabad', 'Gujarat', 'Vatva industrial estate'],
  ['Coimbatore', 'Tamil Nadu', 'Kurichi industrial estate'],
];

const COMPANY_NAMES = [
  'Avenpact Alloy Works',
  'Nivaro Polymer Recovery',
  'Orbelin Pallet Works',
  'Kaveriloom Circular Textiles',
  'Tensora Board Converting',
  'Velmora Glass Reuse',
  'Suryavaan Components',
  'Pravanta Regrind Works',
  'Trivenoak Packaging',
  'Coirvale Fabric Recovery',
  'Vistaply Paper Systems',
  'Maravik Industrial Reuse',
  'Riveloop Sheet Fabrication',
  'Asterweft Technical Textiles',
  'Nexora Crate Workshop',
  'Pavitrax Surplus Supplies',
  'Orbinest Resource Recovery',
  'Indovale Material Handling',
  'Tervalin Industrial Recovery',
  'Sahyan Reuse Workshop',
];

const BUSINESS_KINDS = [
  [
    'fabricator',
    'Metal fabrication',
    'Sorts production offcuts from sheet cutting and extrusion work.',
  ],
  [
    'recycler',
    'Polymer recovery',
    'Grades clean factory regrind and reusable polymer packaging.',
  ],
  [
    'workshop',
    'Industrial transport packaging',
    'Sorts dry wood pallets, crating panels and timber remnants.',
  ],
  [
    'manufacturer',
    'Textile conversion',
    'Handles dry fabric roll overruns and sorted cutting remnants.',
  ],
  [
    'supplier',
    'Paper packaging',
    'Consolidates reusable carton blanks, paper rolls and board stock.',
  ],
  [
    'sme',
    'Resource recovery',
    'Collects clean industrial surplus, with separate storage by material.',
  ],
];

const MATERIALS = [
  [
    [
      'Stainless steel sheet offcuts',
      '304 stainless',
      'kg',
      128,
      'unused_offcut',
      'Flat pieces with dry surfaces and sorted gauges.',
    ],
    [
      'Aluminium extrusion offcuts',
      '6063 aluminium',
      'kg',
      148,
      'unused_offcut',
      'Unpainted extrusion sections sorted for reuse.',
    ],
    [
      'Copper wire remnants',
      'Bare copper',
      'kg',
      625,
      'unused_offcut',
      'Clean uninsulated wire loops packed in bins.',
    ],
    [
      'Mild steel sheet strips',
      'IS 2062-style mild steel',
      'kg',
      44,
      'unused_offcut',
      'Straight strips from nesting and shear operations.',
    ],
    [
      'Brass machining turnings',
      'Sorted yellow brass',
      'kg',
      332,
      'other_clean',
      'Dry turnings segregated from other metals.',
    ],
    [
      'Galvanized steel blanks',
      'Zinc-coated sheet',
      'kg',
      63,
      'unused_surplus',
      'Unused coated blanks laid flat and bundled.',
    ],
  ],
  [
    [
      'HDPE regrind granules',
      'Natural HDPE',
      'kg',
      58,
      'clean_regrind',
      'Single-stream granules from clean production stock.',
    ],
    [
      'Rigid PVC pipe offcuts',
      'Unplasticized PVC',
      'kg',
      35,
      'unused_offcut',
      'Dry pieces from pipe trimming, sorted by diameter.',
    ],
    [
      'LDPE packaging film rolls',
      'Clear LDPE',
      'Roll',
      940,
      'unused_surplus',
      'Unused clear film rolls with intact cores.',
    ],
    [
      'PP injection molding sprues',
      'Natural polypropylene',
      'kg',
      42,
      'clean_regrind',
      'Clean single-polymer molding remnants.',
    ],
    [
      'Clear PET sheet offcuts',
      'Clear PET',
      'kg',
      48,
      'unused_offcut',
      'Dry transparent PET sheet remnants without coating.',
    ],
    [
      'Reusable HDPE transit crates',
      'Vented HDPE',
      'Unit',
      285,
      'reusable_grade_a',
      'Clean nesting crates from a packaging changeover.',
    ],
  ],
  [
    [
      'Heat-treated wooden pallets',
      'Mixed softwood',
      'Unit',
      425,
      'reusable_grade_a',
      'Dry pallet stock sorted for intact boards and runners.',
    ],
    [
      'Pine timber offcuts',
      'Kiln-dried pine',
      'kg',
      16,
      'unused_offcut',
      'Short sections from clean crating timber.',
    ],
    [
      'Plywood panel strips',
      'Commercial plywood',
      'Unit',
      132,
      'unused_offcut',
      'Stacked dry strips from furniture panel cutting.',
    ],
    [
      'Reusable crate side panels',
      'Uncoated softwood',
      'Unit',
      155,
      'reusable_grade_a',
      'Separated panels with protruding fasteners removed.',
    ],
    [
      'Dry hardwood blocks',
      'Mixed hardwood',
      'kg',
      25,
      'unused_offcut',
      'Short squared blocks grouped by approximate length.',
    ],
    [
      'Clean sawdust batches',
      'Untreated wood',
      'kg',
      8,
      'other_clean',
      'Dry sawdust collected from untreated wood cutting.',
    ],
  ],
  [
    [
      'Unused corrugated shipping cartons',
      'Five-ply kraft',
      'Unit',
      36,
      'unused_surplus',
      'Dry flat-packed cartons from an overrun.',
    ],
    [
      'Kraft paper roll remnants',
      'Uncoated kraft',
      'Roll',
      1120,
      'unused_offcut',
      'Partial rolls with consistent width and sound cores.',
    ],
    [
      'Plain carton board sheets',
      'Unprinted carton board',
      'kg',
      29,
      'unused_surplus',
      'Clean flat board bundles without lamination.',
    ],
    [
      'Baled corrugated cardboard',
      'Sorted OCC',
      'MT',
      14700,
      'dry_baled',
      'Dry sorted packaging bales ready for handling.',
    ],
    [
      'Corrugated divider pads',
      'Recycled kraft board',
      'Unit',
      8,
      'unused_surplus',
      'Unused dividers and flat pads, bundled by size.',
    ],
    [
      'Wrapping paper roll surplus',
      'Uncoated wrapping paper',
      'Roll',
      520,
      'unused_surplus',
      'Unopened wrapping rolls from discontinued packing runs.',
    ],
  ],
  [
    [
      'Cotton cutting remnants',
      'Woven cotton',
      'kg',
      59,
      'unused_offcut',
      'Dry textile trim segregated by broad color family.',
    ],
    [
      'Canvas roll offcuts',
      'Uncoated cotton canvas',
      'Roll',
      1260,
      'unused_offcut',
      'Short canvas roll ends wrapped for storage.',
    ],
    [
      'Denim fabric pieces',
      'Cotton-rich denim',
      'kg',
      72,
      'unused_offcut',
      'Clean blue denim cutting pieces packed by shade.',
    ],
    [
      'Polyester webbing trim',
      'Woven polyester',
      'kg',
      86,
      'unused_offcut',
      'Sorted short webbing sections suitable for sampling.',
    ],
    [
      'Woven jute roll surplus',
      'Natural jute',
      'Roll',
      810,
      'unused_surplus',
      'Dry rolls from a packaging specification change.',
    ],
    [
      'Linen fabric swatch pieces',
      'Linen blend',
      'kg',
      115,
      'unused_offcut',
      'Dry swatch remnants sorted and boxed.',
    ],
  ],
  [
    [
      'Clear glass panel offcuts',
      'Clear float glass',
      'Unit',
      185,
      'unused_offcut',
      'Cut panels held vertically in protected racks for safe pickup.',
    ],
    [
      'Ceramic tile surplus boxes',
      'Glazed ceramic',
      'Unit',
      190,
      'unused_surplus',
      'Intact tile pieces boxed and separated by finish.',
    ],
    [
      'Rubber gasket rings',
      'Clean EPDM',
      'Unit',
      18,
      'unused_surplus',
      'Unused rings from a manufacturing changeover.',
    ],
    [
      'Clean cork blocks',
      'Agglomerated cork',
      'Unit',
      30,
      'unused_offcut',
      'Dry solid cork blocks grouped by size.',
    ],
    [
      'Reusable concrete pavers',
      'Uncoated concrete',
      'Unit',
      44,
      'reusable_grade_a',
      'Intact pavers stacked with chipping visibly sorted out.',
    ],
    [
      'Packaging foam offcuts',
      'Closed-cell polyethylene',
      'kg',
      29,
      'unused_offcut',
      'Clean cushioning remnants from fabrication.',
    ],
  ],
];

const photo = (number) =>
  '/uploads/materials/d3a00000-0000-4000-8000-' +
  String(number).padStart(12, '0') +
  '.webp';
const saleCounts = [14, 14, 13, 13, 13, 13];
const exchangeCounts = [4, 4, 4, 4, 4, 5];
const reviewStatuses = ['pending', 'pending', 'changes_requested', 'rejected'];

function businesses() {
  return COMPANY_NAMES.map((name, index) => {
    const [city, state, area] = LOCATIONS[index % LOCATIONS.length];
    const [businessType, industryCategory, detail] =
      BUSINESS_KINDS[index % BUSINESS_KINDS.length];
    const slug = name.toLowerCase().split(' ')[0];
    return {
      slug,
      email: slug + '@example.test',
      businessName: name,
      fullName: 'Demo Logistics Desk',
      phone: '+00000000' + String(index + 1).padStart(2, '0'),
      role: 'business',
      isActive: true,
      businessType,
      industryCategory,
      city,
      state,
      businessAddress: area + ' (illustrative pickup area)',
      businessPreference: ['both', 'supplying', 'both', 'sourcing', 'both'][
        index % 5
      ],
      preferredCategories: [MATERIAL_CATEGORIES[index % 6]],
      reviewStatus: reviewStatuses[index - 16] || 'approved',
      businessDescription:
        detail + ' Fictional WasteMatch demonstration business.',
    };
  });
}

function listings(now) {
  return MATERIALS.flatMap((products, categoryIndex) =>
    Array.from({ length: 20 }, (_, number) => {
      const [name, materialGrade, unit, price, condition, details] =
        products[number % products.length];
      const index = categoryIndex * 20 + number;
      const supplierIndex =
        number === 19 && categoryIndex < 4
          ? 16 + categoryIndex
          : (number * 3 + categoryIndex) % 16;
      const [city, state, area] = LOCATIONS[supplierIndex % LOCATIONS.length];
      const rotation = (number * 7) % 20;
      const transactionMode =
        rotation < saleCounts[categoryIndex]
          ? 'sale'
          : rotation < saleCounts[categoryIndex] + exchangeCounts[categoryIndex]
            ? 'exchange'
            : 'donation';
      const minimum = { kg: 25, MT: 0.5, Roll: 2, Unit: 10 }[unit];
      const total = {
        kg: 150 + number * 28,
        MT: 3 + number / 2,
        Roll: 12 + number * 2,
        Unit: 40 + number * 7,
      }[unit];
      const status =
        number === 17 ? 'paused' : number === 18 ? 'withdrawn' : 'active';
      const variant = [
        'sorted stock',
        'dispatch lot',
        'warehouse overrun',
        'consolidated lot',
      ][Math.floor(number / 6)];
      const imageNumber = categoryIndex * 6 + (number % products.length) + 1;
      const date = new Date(
        now.getTime() - (2 + ((index * 19) % 150)) * 86400000 - index * 60000,
      );
      return {
        key: String(index + 1).padStart(3, '0'),
        supplierIndex,
        title: name + ' · ' + variant + ', ' + city,
        category: MATERIAL_CATEGORIES[categoryIndex],
        materialGrade,
        unit,
        condition,
        status,
        description:
          details +
          ' Staged in ' +
          area +
          '. Quantity is illustrative for a fictional demo lot.',
        transactionMode,
        totalQuantity: total,
        minOrderQuantity: minimum,
        availableQuantity:
          number === 16 ? 0 : number === 15 ? minimum * 2 : total,
        pricePerUnit:
          transactionMode === 'sale'
            ? Math.round(price * (0.91 + (number % 8) * 0.025))
            : 0,
        exchangePreferences:
          transactionMode === 'exchange'
            ? 'Open to exchanging clean industrial packaging or compatible reusable surplus.'
            : '',
        pickupLocation: {
          city,
          state,
          address: area + ' (demo pickup area)',
          loadingAccess:
            'Warehouse pickup by prior arrangement (illustrative).',
        },
        specifications: [
          { label: 'Grade or stock type', value: materialGrade },
          { label: 'Handling', value: 'Dry, segregated lot' },
        ],
        images: [
          {
            url: photo(imageNumber),
            alt: 'Illustrative photo of ' + name.toLowerCase(),
          },
          {
            url: photo(37 + categoryIndex),
            alt:
              'Representative ' +
              MATERIAL_CATEGORIES[categoryIndex].toLowerCase() +
              ' photo',
          },
        ],
        isNonHazardousConfirmed: true,
        createdAt: date,
        updatedAt: date,
      };
    }),
  );
}

module.exports = { businesses, listings };
