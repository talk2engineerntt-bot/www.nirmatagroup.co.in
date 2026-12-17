import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Building2,
  Calculator,
  CalendarRange,
  ClipboardList,
  Compass,
  DraftingCompass,
  HardHat,
  Handshake,
  KeyRound,
  Landmark,
  Leaf,
  ListChecks,
  Map,
  PenTool,
  Ruler,
  Scale,
  Stamp,
  Truck,
  Users,
  Waves,
  Zap,
  Droplets,
  Home,
  Route,
  Fence,
  Trees,
  Factory,
  FileText,
  FolderOpen,
  Gavel,
  Layers,
  TestTube2,
} from "lucide-react";

export const PHONE_LINES = [
  {
    title: "Construction related queries",
    prompt: "Hello Nirmata Group, I have a construction related query.",
    phones: [
      { display: "+91 78920 20583", tel: "+917892020583" },
      { display: "+91 91643 47403", tel: "+919164347403" },
    ],
  },
  {
    title: "Legal consultancy services",
    prompt: "Hello Nirmata Group, I wish to consult the legal desk.",
    phones: [
      { display: "+91 91642 14944", tel: "+919164214944" },
      { display: "+91 96111 57730", tel: "+919611157730" },
    ],
  },
  {
    title: "SAKHI Home Products",
    prompt: "Hello Nirmata Group, I would like the price of a SAKHI Home Product.",
    phones: [
      { display: "+91 91875 96374", tel: "+919187596374" },
      { display: "+91 97400 81540", tel: "+919740081540" },
    ],
  },
] as const;

export const ADDRESS =
  "Sy. No. 283/2, Ground Floor, H. No. 1328, Sambra Airport Main Road, Mutaga Post, Belagavi – 590016.";

export const EMAIL = "groupnirmata@gmail.com";
export const WEB = "www.nirmatagroup.co.in";
export const WEB_HREF = "https://www.nirmatagroup.co.in";
export const GST = "29AVMPN5153E1ZB";

export const ABOUT_PARAS = [
  "We are a collaborative practice of engineers, contractors and legal advisors, bringing every aspect of a project together under one roof. From land surveying, planning and design to execution, contracts, documentation and legal matters, we ensure that every stage is connected and coordinated within a single professional team — rather than being fragmented across different offices.",
  "Headquartered in Belagavi, we are actively undertaking government, institutional and private-sector projects across various cities and regions of Karnataka. Our work spans projects of different scales and complexities, supported by a multidisciplinary team that understands the complete picture.",
  "With the people who plan, design, execute and safeguard the legal and contractual aspects working together, our clients benefit from continuity, accountability and a shared understanding of every project.",
] as const;

export const ABOUT_CLOSE = "One team. Multiple disciplines. Across Karnataka. One unified approach to getting things done.";

export const ABOUT_ROLES = [
  {
    title: "Engineers",
    text: "Surveying, soil tests, planning, detailed project reports, architectural and structural design, estimation, costing and consultation.",
    image: "/photos/display/team-engineer-3.jpg",
    alt: "Civil engineer in a white Nirmata Group helmet studying drawings on site",
  },
  {
    title: "Contractors",
    text: "Sub contract, item rate and back-to-back execution, with manpower and machinery for buildings, roads, drainage and allied works.",
    image: "/photos/display/team-contractor-4.jpg",
    alt: "Two contractors, one in a green helmet and one in a white helmet, standing and directing labourers on site",
  },
  {
    title: "Legal advisors",
    text: "Construction-related legal services, arbitration, documentation, and personal court matters.",
    image: "/photos/display/team-advocates-2.jpg",
    alt: "Two legal advisors standing, with the third seated at the office desk",
  },
] as const;

export const VISION =
  "To be a preferred and trusted infrastructure partner, known for engineering excellence, quality execution and long-term value creation.";

export const MISSION =
  "To deliver sustainable, safe and cost-effective construction and consultancy solutions through innovation, professionalism and client commitment.";

export type Named = { title: string; icon: LucideIcon; note?: string };

export const CORE_SERVICES: Named[] = [
  { title: "Engineering Consultancy", icon: DraftingCompass },
  { title: "Construction & Project Management", icon: HardHat },
  { title: "Contracting & Execution", icon: Building2 },
  { title: "Legal Advisory & Compliance", icon: Scale },
  { title: "Project Planning & Estimation", icon: ClipboardList },
  { title: "Official Coordination & Approvals", icon: Stamp },
  { title: "Surveying & Site Services", icon: Map },
  { title: "Architectural & Structural Design", icon: Compass },
];

export const SPECIALIZED: Named[] = [
  { title: "Surveying & Site Mapping", icon: Map },
  { title: "Planning & Project Scheduling", icon: CalendarRange },
  { title: "Estimation (BOQ & Rate Analysis)", icon: Calculator },
  { title: "Design & Engineering", icon: PenTool },
  { title: "Architectural Design & Approvals", icon: Landmark },
  { title: "Structural Design & Analysis", icon: Ruler },
  { title: "Manpower Supply", icon: Users },
  { title: "Machinery Supply", icon: Truck },
  { title: "Turnkey Projects (Design to Handover)", icon: KeyRound },
  { title: "Sub Contracting", icon: Handshake },
  { title: "Back to Back Contracting (Principal to Principal)", icon: ArrowLeftRight },
  { title: "Item Rate Contracting (IRC)", icon: ListChecks },
  { title: "Sq.Ft. Rate Contracting (Turnkey / Package)", icon: Building2 },
];

export type SectorGroup = "Buildings" | "Roads" | "Drainage" | "Utilities" | "Land & water";

export type Sector = {
  title: string;
  group: SectorGroup;
  blurb: string;
  image: string;
  icon: LucideIcon;
};

export const SECTORS: Sector[] = [
  {
    title: "Building Construction",
    group: "Buildings",
    blurb: "Institutional, commercial, industrial and residential buildings.",
    image: "/photos/display/building.jpg",
    icon: Building2,
  },
  {
    title: "Framed Fabrication",
    group: "Buildings",
    blurb: "Design, fabrication and erection of steel structures and industrial sheds.",
    image: "/photos/display/steel.jpg",
    icon: Factory,
  },
  {
    title: "Bitumen Road",
    group: "Roads",
    blurb: "Construction of bituminous roads including subgrade, base and wearing course.",
    image: "/photos/display/bitumen.jpg",
    icon: Route,
  },
  {
    title: "CC Road",
    group: "Roads",
    blurb: "Rigid concrete roads for durable and low-maintenance infrastructure.",
    image: "/photos/display/cc-road.jpg",
    icon: Fence,
  },
  {
    title: "SWD Drain",
    group: "Drainage",
    blurb: "Storm water drainage systems, collection drains, culverts and allied works.",
    image: "/photos/display/drain.jpg",
    icon: Waves,
  },
  {
    title: "UGD",
    group: "Drainage",
    blurb: "Underground drainage networks, sewer lines, manholes and associated structures.",
    image: "/photos/display/ugd.jpg",
    icon: Droplets,
  },
  {
    title: "Landscaping",
    group: "Land & water",
    blurb: "Horticulture, hardscaping, green zones and site development.",
    image: "/photos/display/landscape.jpg",
    icon: Trees,
  },
  {
    title: "Lake Redevelopment",
    group: "Land & water",
    blurb:
      "Rejuvenation, desilting, bund strengthening, waterfront development and eco-restoration.",
    image: "/photos/display/lake.jpg",
    icon: Waves,
  },
  {
    title: "Electrical Works",
    group: "Utilities",
    blurb: "Internal and external electrification, LT/HT works, street lighting and utilities.",
    image: "/photos/display/electrical.jpg",
    icon: Zap,
  },
  {
    title: "Plumbing Works",
    group: "Utilities",
    blurb: "Water supply, sanitary systems, pumping and allied plumbing services.",
    image: "/photos/display/plumbing.jpg",
    icon: Droplets,
  },
  {
    title: "Real Estate",
    group: "Buildings",
    blurb: "Development, construction and marketing of residential and commercial properties.",
    image: "/photos/display/realestate.jpg",
    icon: Home,
  },
  {
    title: "Plot Layout & Development",
    group: "Land & water",
    blurb:
      "Land development, layout planning, roads, drains, water supply, utilities and allied infrastructure.",
    image: "/photos/display/plots.jpg",
    icon: Leaf,
  },
];

export const SECTOR_FILTERS = ["All", "Buildings", "Roads", "Drainage", "Utilities", "Land & water"] as const;

export const MODELS = [
  "Turnkey Projects (Design to Handover)",
  "Item Rate Contracting (IRC)",
  "Sq.Ft. Rate Contracting (Turnkey / Package)",
  "Sub Contracting",
  "Back to Back Contracting (Principal Agency to Principal Agency)",
  "Manpower Supply",
  "Machinery Supply & Deployment",
] as const;

export const DEPARTMENTS = [
  { title: "Smart City Projects", note: "Urban infrastructure programmes" },
  { title: "BUDA", note: "Belagavi Urban Development Authority" },
  { title: "PWD", note: "Public Works Department" },
  { title: "Tourism Department", note: "Tourism works and facilities" },
  { title: "City Corporation", note: "Municipal Corporation" },
  { title: "Private Sector", note: "Developers and institutions" },
] as const;

export const REASONS = [
  { title: "Experienced & Multidisciplinary Team", icon: Users },
  { title: "End-to-End Solutions", icon: KeyRound },
  { title: "Quality, Safety & Compliance", icon: Scale },
  { title: "Timely Execution", icon: CalendarRange },
  { title: "Cost-Effective & Reliable", icon: Calculator },
  { title: "Strong Coordination & Approvals", icon: Stamp },
] as const;

export const GALLERY = [
  { src: "/photos/display/building.jpg", label: "Institutional buildings" },
  { src: "/photos/display/bitumen.jpg", label: "Bitumen roads" },
  { src: "/photos/display/landscape.jpg", label: "Landscaping" },
  { src: "/photos/display/lake.jpg", label: "Lake redevelopment" },
  { src: "/photos/display/steel.jpg", label: "Framed fabrication" },
] as const;

export const NAV = [
  { id: "engineering", href: "/engineering", label: "Engineering Services", short: "Engineering" },
  { id: "construction", href: "/construction", label: "Construction Services", short: "Construction" },
  { id: "legal", href: "/legal", label: "Legal Services", short: "Legal" },
  { id: "tools", href: "/tools", label: "Engineering Tools", short: "Tools" },
  { id: "products", href: "/products", label: "Products", short: "Products" },
] as const;

export const INFRASUITE = {
  label: "InfraSuite",
  href: "https://infrasuite-preview.emergent.host",
  summary:
    "An integrated digital workspace for civil engineering professionals, contractors and consultants.",
} as const;

export type DeskId = (typeof NAV)[number]["id"];

export type DeskItem = {
  title: string;
  summary: string;
  icon: LucideIcon;
};

export const DESKS: {
  id: DeskId;
  label: string;
  short: string;
  lead: string;
  items: DeskItem[];
}[] = [
  {
    id: "engineering",
    label: "Engineering Services",
    short: "Engineering",
    lead: "Survey, investigation, design and costing before and alongside the works.",
    items: [
      { title: "Surveying", summary: "Land and site survey, mapping and setting out.", icon: Map },
      { title: "Soil Test", summary: "Soil investigation to inform foundation and structural design.", icon: TestTube2 },
      { title: "Planning", summary: "Project planning and scheduling, from brief to programme.", icon: CalendarRange },
      { title: "DPR", summary: "Detailed Project Reports prepared for sanction and execution.", icon: FileText },
      { title: "Architectural Designing", summary: "Architectural design for institutional, commercial and residential works.", icon: Landmark },
      { title: "Structural Designing", summary: "Structural design and analysis for buildings and frames.", icon: Ruler },
      { title: "Estimation & Costing", summary: "Bills of quantities, rate analysis and cost estimates.", icon: Calculator },
      { title: "Consultation", summary: "Engineering consultation through planning, design and execution.", icon: PenTool },
    ],
  },
  {
    id: "construction",
    label: "Construction Services",
    short: "Construction",
    lead: "How the work is taken up: subcontract, item rate, back to back, manpower or machinery.",
    items: [
      { title: "Sub Contract", summary: "Execution taken up as a subcontractor under a principal agency.", icon: Handshake },
      { title: "Item Rate", summary: "Item rate contracting, measured and paid item by item.", icon: ListChecks },
      { title: "Back to Back", summary: "Back-to-back contracting between principal agencies.", icon: ArrowLeftRight },
      { title: "Manpower Supply", summary: "Site manpower supplied for the works.", icon: Users },
      { title: "Machinery Supply", summary: "Plant and machinery supplied and deployed on site.", icon: Truck },
    ],
  },
  {
    id: "legal",
    label: "Legal Services",
    short: "Legal",
    lead: "Construction-related legal work, arbitration, documents, and personal court matters.",
    items: [
      {
        title: "Construction Related Legal Services",
        summary: "Legal services for construction contracts, claims and project works.",
        icon: HardHat,
      },
      {
        title: "Arbitration",
        summary: "Arbitration of disputes arising from contracts and project works.",
        icon: Gavel,
      },
      {
        title: "Documentation Maintaining",
        summary: "Maintaining project and legal documents through the matter.",
        icon: FolderOpen,
      },
      {
        title: "Personal Court Matters",
        summary: "Personal court matters, taken up on instruction and conducted through the court.",
        icon: Scale,
      },
    ],
  },
];

export const PRODUCT_RANGE = {
  title: "SAKHI Products",
  brand: "Nirmata Groups",
  background: [
    "Nirmata Groups presents SAKHI Home Products. The range is prepared with women's self-help groups in Belagavi and the districts around it, in small batches and by local methods.",
    "SAKHI Products is a master catalogue of 5 categories and 50 products, ten in each group.",
    "The making stays with the women. Nirmata Groups helps with coordination, packing and reaching homes and institutions that want these goods from a known source in this region.",
  ],
  groups: [
    {
      title: 'SAKHI Food Products',
      note: 'Ten kitchen staples: powders, masalas and pickle.',
      items: [
        { name: 'Turmeric Powder', note: 'Turmeric Powder', image: '/photos/products/turmeric.jpg' },
        { name: 'Red Chilli Powder', note: 'Red Chilli Powder', image: '/photos/products/chilli.jpg' },
        { name: 'Coriander Powder', note: 'Coriander Powder', image: '/photos/products/coriander.jpg' },
        { name: 'Garam Masala', note: 'Garam Masala', image: '/photos/products/garam-masala.jpg' },
        { name: 'Sambar Powder', note: 'Sambar Powder', image: '/photos/products/sambar-powder.jpg' },
        { name: 'Rasam Powder', note: 'Rasam Powder', image: '/photos/products/rasam-powder.jpg' },
        { name: 'Biryani Masala', note: 'Biryani Masala', image: '/photos/products/biryani-masala.jpg' },
        { name: 'Cumin Powder', note: 'Cumin Powder', image: '/photos/products/cumin.jpg' },
        { name: 'Coconut Powder', note: 'Coconut Powder', image: '/photos/products/coconut.jpg' },
        { name: 'Mango Pickle', note: 'Mango Pickle', image: '/photos/products/pickle.jpg' },
      ],
    },
    {
      title: 'SAKHI Pooja Products',
      note: 'Ten items for the lamp, the altar and havan.',
      items: [
        { name: 'Cotton Wicks (Pooja Batti)', note: 'Cotton Wicks (Pooja Batti)', image: '/photos/products/wicks.jpg' },
        { name: 'Agarbatti (Incense Sticks)', note: 'Agarbatti (Incense Sticks)', image: '/photos/products/agarbatti.jpg' },
        { name: 'Dhoop Sticks', note: 'Dhoop Sticks', image: '/photos/products/dhoop.jpg' },
        { name: 'Camphor (Kapoor)', note: 'Camphor (Kapoor)', image: '/photos/products/kapoor.jpg' },
        { name: 'Haldi Powder', note: 'Haldi Powder', image: '/photos/products/haldi.jpg' },
        { name: 'Kumkum', note: 'Kumkum', image: '/photos/products/kumkum.jpg' },
        { name: 'Pooja Oil', note: 'Pooja Oil', image: '/photos/products/pooja-oil.jpg' },
        { name: 'Ghee Wicks', note: 'Ghee Wicks', image: '/photos/products/ghee-wicks.jpg' },
        { name: 'Sambrani Cups', note: 'Sambrani Cups', image: '/photos/products/sambrani.jpg' },
        { name: 'Havan Samagri', note: 'Havan Samagri', image: '/photos/products/havan.jpg' },
      ],
    },
    {
      title: 'SAKHI Home Essentials',
      note: 'Ten cleaners and wash products for the house.',
      items: [
        { name: 'White Phenyl', note: 'White Phenyl', image: '/photos/products/phenyle.jpg' },
        { name: 'Black Phenyl', note: 'Black Phenyl', image: '/photos/products/black-phenyl.jpg' },
        { name: 'Floor Cleaner', note: 'Floor Cleaner', image: '/photos/products/floor-cleaner.jpg' },
        { name: 'Toilet Cleaner', note: 'Toilet Cleaner', image: '/photos/products/toilet-cleaner.jpg' },
        { name: 'Glass Cleaner', note: 'Glass Cleaner', image: '/photos/products/glass-cleaner.jpg' },
        { name: 'Liquid Detergent', note: 'Liquid Detergent', image: '/photos/products/liquid-detergent.jpg' },
        { name: 'Washing Powder', note: 'Washing Powder', image: '/photos/products/washing-powder.jpg' },
        { name: 'Dishwash Liquid', note: 'Dishwash Liquid', image: '/photos/products/dishwash-liquid.jpg' },
        { name: 'Dishwash Bar', note: 'Dishwash Bar', image: '/photos/products/dishwash-bar.jpg' },
        { name: 'Room Freshener', note: 'Room Freshener', image: '/photos/products/freshener.jpg' },
      ],
    },
    {
      title: 'SAKHI Personal Care',
      note: 'Ten herbal soaps, hair care and daily wash items.',
      items: [
        { name: 'Herbal Bathing Soap', note: 'Herbal Bathing Soap', image: '/photos/products/soap.jpg' },
        { name: 'Ayurvedic Shampoo', note: 'Ayurvedic Shampoo', image: '/photos/products/shampoo.jpg' },
        { name: 'Hair Conditioner', note: 'Hair Conditioner', image: '/photos/products/conditioner.jpg' },
        { name: 'Moisturising Lotion', note: 'Moisturising Lotion', image: '/photos/products/lotion.jpg' },
        { name: 'Herbal Hair Oil', note: 'Herbal Hair Oil', image: '/photos/products/hair-oil.jpg' },
        { name: 'Face Wash', note: 'Face Wash', image: '/photos/products/face-wash.jpg' },
        { name: 'Handwash', note: 'Handwash', image: '/photos/products/handwash.jpg' },
        { name: 'Body Wash', note: 'Body Wash', image: '/photos/products/body-wash.jpg' },
        { name: 'Aloe Vera Gel', note: 'Aloe Vera Gel', image: '/photos/products/aloe-gel.jpg' },
        { name: 'Perfume / Body Spray', note: 'Perfume / Body Spray', image: '/photos/products/perfume.jpg' },
      ],
    },
    {
      title: 'SAKHI Eco-Friendly Products',
      note: 'Ten paper and compostable items for daily use.',
      items: [
        { name: 'Kraft Paper Bags', note: 'Kraft Paper Bags', image: '/photos/products/kraft-bags.jpg' },
        { name: 'Disposable Paper Cups', note: 'Disposable Paper Cups', image: '/photos/products/paper-cups.jpg' },
        { name: 'Disposable Paper Plates', note: 'Disposable Paper Plates', image: '/photos/products/paper-plates.jpg' },
        { name: 'Paper Bowls', note: 'Paper Bowls', image: '/photos/products/paper-bowls.jpg' },
        { name: 'Paper Food Containers', note: 'Paper Food Containers', image: '/photos/products/paper-containers.jpg' },
        { name: 'Paper Straws', note: 'Paper Straws', image: '/photos/products/paper-straws.jpg' },
        { name: 'Paper Napkins', note: 'Paper Napkins', image: '/photos/products/paper-napkins.jpg' },
        { name: 'Areca Leaf Plates', note: 'Areca Leaf Plates', image: '/photos/products/areca-plates.jpg' },
        { name: 'Compostable Garbage Bags', note: 'Compostable Garbage Bags', image: '/photos/products/compost-bags.jpg' },
        { name: 'Paper Carry Bags', note: 'Paper Carry Bags', image: '/photos/products/paper-carry.jpg' },
      ],
    },
  ],
} as const;
