/**
 * How each product is drawn in the studio (see /studio and
 * presentation/tools/render-products.mjs). The kind picks the package model;
 * the label text is what is printed on it. Everything uses the same white,
 * baby-blue and navy palette so the catalog looks like one family.
 * Brand names other than "Goodson Select" are fictional house brands.
 */
import type { LabelSpec, PackKind, PillKind } from "@/lib/three/models";

export type RenderSpec = {
  kind: PackKind;
  label: LabelSpec;
  /** Pills lying next to the package. */
  pills?: {
    color: keyof typeof import("@/lib/three/models").PILL_COLORS;
    kind: PillKind;
    count: number;
  };
  /** Box proportions (width, height, depth). */
  size?: [number, number, number];
};

const S = "Goodson Select";

export const PRODUCT_RENDERS: Record<string, RenderSpec> = {
  // Pain relief
  "select-acetaminophen-500": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Acetaminophen",
      sub: "500 mg",
      count: "100 caplets",
      tag: "Pain reliever · Fever reducer",
      accent: "blue",
    },
    pills: { color: "white", kind: "capsule", count: 3 },
  },
  "select-aspirin-81": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Low-Dose Aspirin",
      sub: "81 mg",
      count: "120 tablets",
      tag: "Pain reliever",
      accent: "baby",
    },
    pills: { color: "amber", kind: "tablet", count: 3 },
  },
  "select-ibuprofen-200": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Ibuprofen",
      sub: "200 mg",
      count: "100 tablets",
      tag: "Pain reliever · NSAID",
      accent: "blue",
    },
    pills: { color: "amber", kind: "tablet", count: 3 },
  },
  "select-naproxen-220": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Naproxen Sodium",
      sub: "220 mg",
      count: "50 caplets",
      tag: "Pain reliever · NSAID",
      accent: "navy",
    },
    pills: { color: "baby", kind: "capsule", count: 3 },
  },
  "heat-wrap-back": {
    kind: "box",
    label: {
      brand: "ThermaCalm",
      title: "Back Heat Wraps",
      sub: "Up to 8 hours of warmth",
      count: "3 wraps",
      accent: "blue",
    },
    size: [1.9, 2.4, 0.7],
  },
  // Cold & flu
  "honey-lozenges": {
    kind: "jar",
    label: {
      brand: "Meadow",
      title: "Honey Lemon Throat Lozenges",
      count: "30 lozenges",
      accent: "baby",
    },
  },
  "saline-nasal-spray": {
    kind: "spray",
    label: {
      brand: "ClearBreeze",
      title: "Saline Nasal Spray",
      sub: "Drug-free",
      count: "1.5 fl oz",
      accent: "baby",
    },
  },
  "select-cough-syrup": {
    kind: "syrup",
    label: {
      brand: S,
      title: "Cough Syrup DM",
      sub: "Cough suppressant",
      count: "8 fl oz",
      accent: "blue",
    },
  },
  "select-daytime-cold": {
    kind: "box",
    label: {
      brand: S,
      title: "Daytime Cold & Flu",
      sub: "Non-drowsy relief",
      count: "24 softgels",
      accent: "blue",
    },
    size: [1.9, 2.5, 0.8],
  },
  "select-loratadine-10": {
    kind: "box",
    label: {
      brand: S,
      title: "Loratadine",
      sub: "10 mg · 24-hour allergy relief",
      count: "30 tablets",
      accent: "baby",
    },
    size: [1.8, 2.3, 0.7],
  },
  // Vitamins
  "kids-gummy-vitamins": {
    kind: "bottle",
    label: {
      brand: "Sunny Kids",
      title: "Gummy Vitamins",
      sub: "Daily multivitamin",
      count: "90 gummies",
      accent: "baby",
    },
    pills: { color: "coral", kind: "gummy", count: 4 },
  },
  "select-multivitamin-50": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Adults 50+ Multivitamin",
      sub: "Complete daily nutrition",
      count: "100 tablets",
      accent: "navy",
    },
    pills: { color: "amber", kind: "tablet", count: 3 },
  },
  "select-vitamin-c": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Vitamin C",
      sub: "1000 mg",
      count: "100 tablets",
      tag: "Immune support",
      accent: "baby",
    },
    pills: { color: "amber", kind: "tablet", count: 3 },
  },
  "select-vitamin-d3": {
    kind: "bottle",
    label: {
      brand: S,
      title: "Vitamin D3",
      sub: "2000 IU",
      count: "120 softgels",
      tag: "Bone & immune support",
      accent: "blue",
    },
    pills: { color: "amber", kind: "softgel", count: 3 },
  },
  // First aid
  "antiseptic-wipes": {
    kind: "box",
    label: {
      brand: "CleanCare",
      title: "Antiseptic Wipes",
      sub: "Individually wrapped",
      count: "40 wipes",
      accent: "baby",
    },
    size: [1.8, 2.2, 0.55],
  },
  "first-aid-kit-family": {
    kind: "box",
    label: {
      brand: S,
      title: "Family First Aid Kit",
      sub: "Home, car & travel",
      count: "140 pieces",
      tag: "+ First aid",
      accent: "blue",
    },
    size: [2.4, 2.0, 0.95],
  },
  "instant-cold-pack": {
    kind: "box",
    label: {
      brand: "ChillFast",
      title: "Instant Cold Packs",
      sub: "No freezer needed",
      count: "2 packs",
      accent: "baby",
    },
    size: [1.8, 2.3, 0.6],
  },
  "select-bandages-assorted": {
    kind: "box",
    label: {
      brand: S,
      title: "Flexible Bandages",
      sub: "Assorted sizes",
      count: "60 bandages",
      accent: "blue",
    },
    size: [1.9, 1.5, 0.7],
  },
  // Personal care
  "gentle-moisturizer": {
    kind: "jar",
    label: {
      brand: "Calmwater",
      title: "Gentle Daily Moisturizer",
      sub: "Fragrance-free",
      count: "12 oz",
      accent: "baby",
    },
    size: [1.1, 1.9, 1.1],
  },
  "lip-balm-shea": {
    kind: "tube",
    label: {
      brand: "Calmwater",
      title: "Shea Lip Balm",
      count: "2 count",
      accent: "blue",
    },
    size: [0.5, 1.2, 0.5],
  },
  "soft-toothbrush-2": {
    kind: "box",
    label: {
      brand: "BrightSmile",
      title: "Soft Toothbrushes",
      sub: "Gentle on gums",
      count: "2 pack",
      accent: "baby",
    },
    size: [2.4, 1.0, 0.5],
  },
  "spf-50-sunscreen": {
    kind: "tube",
    label: {
      brand: "Calmwater",
      title: "Mineral Sunscreen",
      sub: "SPF 50",
      count: "3 oz",
      accent: "blue",
    },
  },
  // Health essentials
  "bp-monitor-arm": {
    kind: "box",
    label: {
      brand: "SteadyPulse",
      title: "Upper Arm Blood Pressure Monitor",
      sub: "Large display · Memory",
      count: "Cuff included",
      accent: "navy",
    },
    size: [2.2, 2.2, 1.0],
  },
  "digital-thermometer": {
    kind: "box",
    label: {
      brand: S,
      title: "Digital Thermometer",
      sub: "Fast, accurate readings",
      count: "Ready in 10 sec",
      accent: "blue",
    },
    size: [2.5, 1.15, 0.6],
  },
  "reading-glasses-2": {
    kind: "box",
    label: {
      brand: "ClearView",
      title: "Reading Glasses",
      sub: "+2.00 strength",
      count: "Lightweight frame",
      accent: "baby",
    },
    size: [2.0, 1.2, 0.55],
  },
  "weekly-pill-organizer": {
    kind: "box",
    label: {
      brand: S,
      title: "Weekly AM/PM Pill Organizer",
      sub: "7 days · Two times a day",
      count: "14 compartments",
      accent: "blue",
    },
    size: [2.3, 1.4, 0.7],
  },
  // Gifts
  "bulldog-mug": {
    kind: "box",
    label: {
      brand: "Downtown Cumming",
      title: "Coffee Mug",
      sub: "Gift boxed",
      count: "12 oz ceramic",
      accent: "navy",
    },
    size: [1.5, 1.6, 1.2],
  },
  "get-well-basket": {
    kind: "box",
    label: {
      brand: "Get Well Soon",
      title: "Gift Basket",
      sub: "Tea, lozenges & comforts",
      count: "Ready to give",
      accent: "baby",
    },
    size: [2.4, 1.9, 1.3],
  },
  "scented-candle": {
    kind: "jar",
    label: {
      brand: "Magnolia Morning",
      title: "Soy Candle",
      sub: "Hand poured",
      count: "8 oz · 45 hr burn",
      accent: "baby",
    },
    size: [1.0, 1.3, 1.0],
  },
  // Prescriptions
  "rx-amoxicillin-500": {
    kind: "bottle",
    label: {
      brand: "Goodson Pharmacy",
      title: "Amoxicillin",
      sub: "500 mg capsules",
      count: "Rx only",
      tag: "Prescription",
      accent: "navy",
    },
    pills: { color: "amber", kind: "capsule", count: 3 },
  },
  "rx-atorvastatin-20": {
    kind: "bottle",
    label: {
      brand: "Goodson Pharmacy",
      title: "Atorvastatin",
      sub: "20 mg tablets",
      count: "Rx only",
      tag: "Prescription",
      accent: "navy",
    },
    pills: { color: "white", kind: "tablet", count: 3 },
  },
  "rx-benzonatate-100": {
    kind: "bottle",
    label: {
      brand: "Goodson Pharmacy",
      title: "Benzonatate",
      sub: "100 mg capsules",
      count: "Rx only",
      tag: "Prescription",
      accent: "navy",
    },
    pills: { color: "baby", kind: "softgel", count: 3 },
  },
  "rx-levothyroxine-50": {
    kind: "bottle",
    label: {
      brand: "Goodson Pharmacy",
      title: "Levothyroxine",
      sub: "50 mcg tablets",
      count: "Rx only",
      tag: "Prescription",
      accent: "navy",
    },
    pills: { color: "baby", kind: "tablet", count: 3 },
  },
  "rx-lisinopril-10": {
    kind: "bottle",
    label: {
      brand: "Goodson Pharmacy",
      title: "Lisinopril",
      sub: "10 mg tablets",
      count: "Rx only",
      tag: "Prescription",
      accent: "navy",
    },
    pills: { color: "coral", kind: "tablet", count: 3 },
  },
  // Home medical
  "compression-socks": {
    kind: "box",
    label: {
      brand: "SteadyStep",
      title: "Compression Socks",
      sub: "15–20 mmHg",
      count: "1 pair",
      accent: "blue",
    },
    size: [1.6, 2.3, 0.6],
  },
  "folding-walker": {
    kind: "box",
    label: {
      brand: "StrideEase",
      title: "Folding Walker",
      sub: "Adjustable height",
      count: "Folds flat",
      accent: "blue",
    },
    size: [1.7, 2.8, 0.7],
  },
  "gel-insoles": {
    kind: "box",
    label: {
      brand: "SteadyStep",
      title: "Gel Comfort Insoles",
      sub: "All-day cushioning",
      count: "1 pair",
      accent: "baby",
    },
    size: [1.6, 2.2, 0.5],
  },
  "knee-brace-hinged": {
    kind: "box",
    label: {
      brand: "FlexGuard",
      title: "Hinged Knee Brace",
      sub: "Stable support",
      count: "Adjustable",
      accent: "navy",
    },
    size: [1.9, 2.4, 0.8],
  },
  "rollator-walker": {
    kind: "box",
    label: {
      brand: "StrideEase",
      title: "Rollator Walker with Seat",
      sub: "Four wheels · Hand brakes",
      count: "Folds for travel",
      accent: "blue",
    },
    size: [2.2, 2.7, 0.9],
  },
  "shower-chair": {
    kind: "box",
    label: {
      brand: "SafeStep",
      title: "Shower Stool with Back",
      sub: "Non-slip feet",
      count: "Tool-free",
      accent: "baby",
    },
    size: [2.1, 2.5, 0.9],
  },
  "walking-cane": {
    kind: "box",
    label: {
      brand: "StrideEase",
      title: "Adjustable Walking Cane",
      sub: "Comfort grip",
      count: "Folds to fit",
      accent: "blue",
    },
    size: [3.0, 1.0, 0.55],
  },
  "wheelchair-folding": {
    kind: "box",
    label: {
      brand: S,
      title: "Comfort Folding Wheelchair",
      sub: "18 in. seat",
      count: "Lightweight",
      accent: "blue",
    },
    size: [2.3, 2.8, 1.0],
  },
  "wrist-brace": {
    kind: "box",
    label: {
      brand: "FlexGuard",
      title: "Wrist Support Brace",
      sub: "Adjustable straps",
      count: "One size",
      accent: "navy",
    },
    size: [1.6, 2.0, 0.6],
  },
  // Old-time remedies
  "camphor-blocks": {
    kind: "box",
    label: {
      brand: "Old Square",
      title: "Camphor Blocks",
      sub: "Traditional",
      count: "4 count",
      accent: "baby",
    },
    size: [1.7, 1.8, 0.6],
  },
  "clove-oil": {
    kind: "dropper",
    label: {
      brand: "Old Square",
      title: "Clove Oil",
      sub: "Traditional remedy",
      count: "1 fl oz",
      accent: "baby",
    },
  },
  "epsom-salt": {
    kind: "box",
    label: {
      brand: S,
      title: "Epsom Salt",
      sub: "Soak & soothe",
      count: "4 lb",
      accent: "blue",
    },
    size: [1.9, 2.3, 0.7],
  },
  "peppermint-spirits": {
    kind: "dropper",
    label: {
      brand: "Old Square",
      title: "Spirits of Peppermint",
      sub: "Traditional remedy",
      count: "1 fl oz",
      accent: "baby",
    },
  },
  "raw-catnip": {
    kind: "box",
    label: {
      brand: "Old Square",
      title: "Raw Catnip",
      sub: "Dried herb",
      count: "1 oz",
      accent: "baby",
    },
    size: [1.5, 2.1, 0.5],
  },
};
