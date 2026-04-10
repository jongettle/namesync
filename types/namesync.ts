// ============================================================
// NameSync — Core Type Definitions
// Session 1 deliverable (final)
//
// Design principles:
//   - Name assembly is deterministic. No runtime AI.
//   - AI is used only in one-time, admin-reviewed CSV import.
//   - Any member can create tokens; only admins can edit or retire them.
//   - Rules define an ordered sequence of required + optional token slots.
//   - Order is set once by the admin and fixed thereafter — that's the convention.
//   - Users fill in values; they cannot reorder slots.
// ============================================================


// ── Primitives ───────────────────────────────────────────────

export type Platform = "hubspot" | "quickbooks" | "raisersEdge" | "generic";

export type AssetType =
  | "email"
  | "workflow"
  | "list"
  | "deal"
  | "file"
  | "campaign"
  | string; // extensible — new platforms bring new asset types

export type Separator = "_" | "-" | " " | ".";

export type UserRole = "admin" | "member";

export type Plan = "free" | "pro";


// ── Token library ─────────────────────────────────────────────
//
// WorkspaceTokens are the org's shared vocabulary.
// Any member can create one; only admins can edit or deactivate.
// Token keys must be unique per workspace.

export interface WorkspaceToken {
  id: string;
  workspace_id: string;

  /** Unique key used in rules, e.g. "campaign" or "region". */
  key: string;

  /**
   * Values accumulated from accepted NameRecords, CSV imports,
   * and admin seed values. Shown as chips in the extension UI.
   * Suggestions only — never enforced.
   */
  suggested_values: string[];

  /** Hint shown below the input field in the extension. */
  description?: string;

  /**
   * Inactive tokens are hidden from the extension and rule builder
   * but preserved so historical NameRecords remain valid.
   * Only admins can set this.
   */
  is_active: boolean;

  created_by: string;   // User.id — any member
  created_at: string;   // ISO 8601

  last_edited_by?: string; // always an admin
  last_edited_at?: string;
}


// ── System tokens (built-in, extension-only) ─────────────────
//
// Always available. Auto-filled by the extension where possible.
// Never stored in the database — the extension hardcodes this set.

export const SYSTEM_TOKENS = [
  { key: "date",       description: "Today's date. Format configured per rule.",  auto_fill: true  },
  { key: "year",       description: "Current year, e.g. 2024.",                   auto_fill: true  },
  { key: "quarter",    description: "Current fiscal quarter, e.g. Q2.",           auto_fill: true  },
  { key: "month",      description: "Current month, e.g. Apr or 04.",             auto_fill: true  },
  { key: "asset_type", description: "Detected from context, e.g. email.",         auto_fill: true  },
  { key: "platform",   description: "Detected from context, e.g. hubspot.",       auto_fill: true  },
  { key: "team",       description: "User's team, set in workspace settings.",    auto_fill: false },
  { key: "user",       description: "Current user's name or initials.",           auto_fill: false },
] as const;

export type SystemTokenKey = typeof SYSTEM_TOKENS[number]["key"];


// ── Naming rule ───────────────────────────────────────────────
//
// A rule is an ordered sequence of token slots for a given
// platform + asset_type. The admin sets the order once at
// creation time — it is fixed for all subsequent name creation.
//
// Users fill in values for each slot in sequence. Required slots
// must be filled; optional slots can be skipped, but if included
// they appear in their defined position in the assembled name.

export interface TokenSlot {
  /** Key of a WorkspaceToken or a SystemTokenKey. */
  key: string;

  /**
   * required: shown as a mandatory field in the extension.
   * optional: shown with a skip affordance; omitted from the
   *           assembled name if left empty.
   */
  role: "required" | "optional";

  /**
   * Narrowed suggestion list for this rule specifically.
   * Replaces (not appends to) the workspace-wide suggested_values
   * when present. Useful when a token like {type} means different
   * things in different rule contexts.
   */
  rule_suggested_values?: string[];

  /** Rule-specific hint, overrides WorkspaceToken.description. */
  hint?: string;
}

export interface NamingRule {
  id: string;
  workspace_id: string;

  /** Omit for rules that apply across all platforms. */
  platform?: Platform;
  asset_type: AssetType;

  /**
   * Ordered token slots. Array index = position in the assembled name.
   * Set by the admin at creation time. Fixed thereafter.
   */
  slots: TokenSlot[];

  separator: Separator;

  /**
   * date-fns format string applied when the {date} system token
   * appears in this rule. e.g. "yyyyMMdd", "yyyy-MM", "yyyyQQ"
   */
  date_format: string;

  /**
   * 2–5 fully assembled example names compliant with this rule.
   * Shown in the extension and dashboard to illustrate intent.
   */
  examples: string[];

  notes?: string;

  created_by: string;
  created_at: string;
  updated_at: string;
}


// ── Workspace ─────────────────────────────────────────────────

export interface WorkspaceMember {
  user_id: string;
  role: UserRole;
  joined_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  plan: Plan;
  members: WorkspaceMember[];
  created_at: string;
}


// ── User ─────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  workspace_id: string;
  role: UserRole;
  created_at: string;
}


// ── Name record (analytics + token feedback loop) ─────────────
//
// Written every time a user completes a name through the extension.
//
// token_values feeds back into WorkspaceToken.suggested_values
// so the suggestion pool grows from real usage automatically.
//
// skipped_slots records which optional slots were omitted —
// useful for surfacing underused tokens to admins.

export interface NameRecord {
  id: string;
  workspace_id: string;
  rule_id: string;
  user_id: string;

  generated_name: string;

  /** true = accepted without edits; false = user modified before saving. */
  accepted: boolean;
  modified_name?: string;

  /** Token values the user filled in. Drives the suggestion feedback loop. */
  token_values: Record<string, string>; // e.g. { date: "20240415", campaign: "spring-sale" }

  /** Keys of optional slots the user chose to skip. */
  skipped_slots: string[];

  source: "extension" | "dashboard";
  created_at: string;
}


// ── CSV import ────────────────────────────────────────────────
//
// Admin uploads a CSV of past names. The system (optionally
// AI-assisted) proposes tokens and rule structures. Admin reviews
// and approves before anything goes live.
// This is the only place in the system where AI touches naming data.

export interface CsvImportProposal {
  id: string;
  workspace_id: string;
  uploaded_by: string;
  uploaded_at: string;

  source_names: string[];

  proposed_tokens: Array<{
    key: string;
    suggested_values: string[];
    confidence: number; // 0–1, shown to admin as a signal quality indicator
  }>;

  proposed_rules: Array<{
    asset_type: AssetType;
    slots: TokenSlot[];
    separator: Separator;
    date_format: string;
    examples: string[];
  }>;

  status: "pending" | "approved" | "rejected";
  reviewed_by?: string;
  reviewed_at?: string;
}


// ============================================================
// Sample data — HubSpot marketing email
// ============================================================
//
// Convention: {date}_{campaign}_{type}_{audience}
// Example:     20240415_spring-sale_promo_smb
//
// Slot breakdown:
//   [0] date      — system token, auto-filled, required
//   [1] campaign  — workspace token, required
//   [2] type      — workspace token, required, narrowed suggestions for email
//   [3] audience  — workspace token, optional

export const sampleWorkspaceTokens: WorkspaceToken[] = [
  {
    id: "tok_campaign",
    workspace_id: "ws_acme_001",
    key: "campaign",
    suggested_values: ["spring-sale", "q2-nurture", "brand-awareness", "partner-launch"],
    description: "Kebab-case campaign slug. Lowercase, no spaces or special characters.",
    is_active: true,
    created_by: "user_jon_001",
    created_at: "2024-03-15T10:00:00Z",
  },
  {
    id: "tok_type",
    workspace_id: "ws_acme_001",
    key: "type",
    suggested_values: ["promo", "nurture", "digest", "onboarding", "transactional"],
    is_active: true,
    created_by: "user_jon_001",
    created_at: "2024-03-15T10:00:00Z",
  },
  {
    id: "tok_audience",
    workspace_id: "ws_acme_001",
    key: "audience",
    suggested_values: ["smb", "enterprise", "all", "trial", "churned"],
    is_active: true,
    created_by: "user_jon_001",
    created_at: "2024-03-15T10:00:00Z",
  },
];

export const sampleRule: NamingRule = {
  id: "rule_hs_email_01",
  workspace_id: "ws_acme_001",
  platform: "hubspot",
  asset_type: "email",

  slots: [
    { key: "date",     role: "required" },
    { key: "campaign", role: "required" },
    { key: "type",     role: "required", rule_suggested_values: ["promo", "digest"] },
    { key: "audience", role: "optional" },
  ],

  separator: "_",
  date_format: "yyyyMMdd",

  examples: [
    "20240415_spring-sale_promo_smb",
    "20240501_q2-nurture_nurture_enterprise",
    "20240610_product-update_digest_all",
    "20240701_brand-awareness_promo",
  ],

  notes:
    "Use the campaign go-live date for {date}, not the asset creation date. " +
    "Campaign slugs: lowercase, kebab-case, no special characters.",

  created_by: "user_jon_001",
  created_at: "2024-03-15T10:00:00Z",
  updated_at: "2024-03-15T10:00:00Z",
};
