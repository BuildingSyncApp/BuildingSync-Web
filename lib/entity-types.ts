// Single source of truth for building entity types — the "different path
// per kind of entity" seam. Stored in Building.type (existing column;
// "residential" is the legacy/default value so existing rows stay valid).
//
// Support levels are honest: "full" = every workflow is built for this
// entity today; "early" = core workflows (maintenance, packages,
// amenities, comms, incidents) work now, vertical-specific layers land
// per the roadmap in docs/ECOSYSTEM-BLUEPRINT.md. UI copy must not
// promise more than this file says.

export const ENTITY_TYPES = [
  {
    value: "residential",
    label: "Rental building",
    blurb: "Apartments and rental units. The fully supported path today.",
    support: "full",
  },
  {
    value: "condo",
    label: "Condo corporation / HOA",
    blurb:
      "Owners, residents, and tenants work today; board governance (meetings, minutes, reserve view) is the next layer.",
    support: "early",
  },
  {
    value: "student",
    label: "Student residence",
    blurb: "Core workflows run today; room assignments and academic-year lease cycles are planned.",
    support: "early",
  },
  {
    value: "commercial",
    label: "Commercial / mixed-use",
    blurb: "Work orders, vendors, and leases run today; deeper accounting is planned.",
    support: "early",
  },
] as const;

export type EntityTypeValue = (typeof ENTITY_TYPES)[number]["value"];

export const ENTITY_TYPE_VALUES = ENTITY_TYPES.map((t) => t.value) as [
  EntityTypeValue,
  ...EntityTypeValue[],
];

export function entityLabel(type: string | null | undefined): string {
  return ENTITY_TYPES.find((t) => t.value === type)?.label ?? "Rental building";
}
