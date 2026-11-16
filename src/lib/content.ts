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
    image: "/photos/team-engineer-3.jpg",
    alt: "Civil engineer in a white Nirmata Group helmet studying drawings on site",
  },
  {
    title: "Contractors",
    text: "Sub contract, item rate and back-to-back execution, with manpower and machinery for buildings, roads, drainage and allied works.",
    image: "/photos/team-contractor-3.jpg",
    alt: "A well-dressed contractor in a green helmet instructing labourers on site",
  },
  {
    title: "Legal advisors",
    text: "Construction-related legal services, arbitration, documentation, and personal court matters.",
    image: "/photos/team-advocates.jpg",
    alt: "Two legal advisors in court dress standing together in the office",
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
    image: "/photos/building.jpg",
    icon: Building2,
  },
  {
    title: "Framed Fabrication",
    group: "Buildings",
    blurb: "Design, fabrication and erection of steel structures and industrial sheds.",
    image: "/photos/steel.jpg",
    icon: Factory,
  },
  {
    title: "Bitumen Road",
    group: "Roads",
    blurb: "Construction of bituminous roads including subgrade, base and wearing course.",
    image: "/photos/bitumen.jpg",
    icon: Route,
  },
  {
    title: "CC Road",
    group: "Roads",
    blurb: "Rigid concrete roads for durable and low-maintenance infrastructure.",
    image: "/photos/cc-road.jpg",
    icon: Fence,
  },
  {
    title: "SWD Drain",
    group: "Drainage",
    blurb: "Storm water drainage systems, collection drains, culverts and allied works.",
    image: "/photos/drain.jpg",
    icon: Waves,
  },
  {
    title: "UGD",
    group: "Drainage",
    blurb: "Underground drainage networks, sewer lines, manholes and associated structures.",
    image: "/photos/ugd.jpg",
    icon: Droplets,
  },
  {
    title: "Landscaping",
    group: "Land & water",
    blurb: "Horticulture, hardscaping, green zones and site development.",
    image: "/photos/landscape.jpg",
    icon: Trees,
  },
  {
    title: "Lake Redevelopment",
    group: "Land & water",
    blurb:
      "Rejuvenation, desilting, bund strengthening, waterfront development and eco-restoration.",
    image: "/photos/lake.jpg",
    icon: Waves,
  },
  {
    title: "Electrical Works",
    group: "Utilities",
    blurb: "Internal and external electrification, LT/HT works, street lighting and utilities.",
    image: "/photos/electrical.jpg",
    icon: Zap,
  },
  {
    title: "Plumbing Works",
    group: "Utilities",
    blurb: "Water supply, sanitary systems, pumping and allied plumbing services.",
    image: "/photos/plumbing.jpg",
    icon: Droplets,
  },
  {
    title: "Real Estate",
    group: "Buildings",
    blurb: "Development, construction and marketing of residential and commercial properties.",
    image: "/photos/realestate.jpg",
    icon: Home,
  },
  {
    title: "Plot Layout & Development",
    group: "Land & water",
    blurb:
      "Land development, layout planning, roads, drains, water supply, utilities and allied infrastructure.",
    image: "/photos/plots.jpg",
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
  { src: "/photos/building.jpg", label: "Institutional buildings" },
  { src: "/photos/bitumen.jpg", label: "Bitumen roads" },
  { src: "/photos/landscape.jpg", label: "Landscaping" },
  { src: "/photos/lake.jpg", label: "Lake redevelopment" },
  { src: "/photos/steel.jpg", label: "Framed fabrication" },
] as const;

export const NAV = [
  { id: "engineering", href: "#engineering", label: "Engineering Services", short: "Engineering" },
  { id: "construction", href: "#construction", label: "Construction Services", short: "Construction" },
  { id: "legal", href: "#legal", label: "Legal Services", short: "Legal" },
] as const;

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
