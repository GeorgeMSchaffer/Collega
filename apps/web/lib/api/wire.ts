/**
 * What the API actually sends, declared here because it cannot be imported.
 *
 * `apps/web` may import `@collega/design-system` and nothing else from the workspace
 * (`SPEC/50-typescript-migration.md` §4.3, enforced by `biome.json`), so
 * the Application layer's own model modules are out of reach, and these are hand-written mirrors.
 *
 * They are deliberately **structural and narrow**: only the fields a screen reads, typed as they
 * arrive over JSON. `createdAtUtc` is a `Date` on the API's own DTO and a string here, because
 * that is what survives `JSON.stringify`; writing `Date` would be a lie the compiler would believe.
 *
 * Keeping the mirror narrow is what makes it cheap to maintain: a field the UI never reads cannot
 * drift, because it is not written down. The corpus in `tools/golden/fixtures/` pins the real
 * shapes, and `apps/api`'s controllers are the source of truth if these two ever disagree.
 */

/** `GET /auth/me`, and the `user` of a login response. */
export type WireCurrentUser = {
  userId: string
  organizationId: string | null
  /** `null` means "belongs to no organization" — a Site Admin — and nothing else. */
  organizationTitle: string | null
  role: string
  firstName: string
  lastName: string
  email: string
  status: string
  portraitDataUrl: string | null
  viewingAs: WireViewingAs | null
}

export type WireViewingAs = {
  realUserId: string
  realUserName: string
  startedAtUtc: string
  expiresAtUtc: string
}

/** `GET /auth/me` alone adds this to the summary (`SPEC/contracts/auth.md`, decision 2026-10-28). */
export type WireMe = WireCurrentUser & { requiresPasswordChange: boolean }

/** `POST /auth/login`. No `accessToken`: decision `08` moved it into the httpOnly cookie. */
export type WireLoginResponse = {
  expiresInSeconds: number
  requiresPasswordChange: boolean
  user: WireCurrentUser
}

/**
 * `GET /organizations` — a Site Admin's list of every tenant.
 *
 * `inviteCode` rides on the list item rather than needing a detail request per row, which is what
 * lets the table comp P locks show it in a column. It is a standing credential: see `Organization`
 * in `lib/types.ts` for what that obliges the screens to do with it.
 *
 * The API spells the name `title`; everything above `lib/api/` calls it a name. The cross-organization
 * settings lists read only that field, but they share this one mirror — two narrower copies of the
 * same endpoint is how the duplicate that had to be merged away here came about.
 */
export type WireOrganizationListItem = {
  organizationId: string
  title: string
  description: string
  inviteCode: string
  city: string | null
  state: string | null
  isArchived: boolean
}

/**
 * `GET /organizations/{id}`.
 *
 * **Wider than the header's narrowness rule usually allows, and for a specific reason:**
 * `PUT /organizations/{id}` is a full replace, so every profile field the form does not post comes
 * back null. The edit form therefore has to read them all in order to write them all back, which
 * makes these fields load-bearing rather than speculative.
 *
 * Still not everything the detail carries. The logo trio and the AI-key metadata stay off: the
 * logo has its own two routes and no screen posts it through this one, and nothing on this surface
 * reads the key fields.
 */
export type WireOrganizationDetail = {
  organizationId: string
  title: string
  description: string
  inviteCode: string
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  phone: string | null
  primaryContactFirstName: string | null
  primaryContactLastName: string | null
  isArchived: boolean
}

/**
 * `GET /users/{id}`, for the screen that edits one.
 *
 * `firstName` and `lastName` apart rather than the list's composed `displayName`, because
 * `PUT /users/{id}` requires both separately — and there is no way back from a display name to the
 * two columns that made it.
 */
export type WireUserDetail = {
  userId: string
  organizationId: string | null
  firstName: string
  lastName: string
  email: string
  role: string
  status: string
  mustChangePassword: boolean
}

/** `POST /organizations/{id}/invite-code/regenerate`. */
export type WireInviteCode = {
  inviteCode: string
}

/**
 * `GET /organizations/{id}/users` — the admin listing, which carries role and status.
 *
 * Not to be confused with `/members`, which is the assignee picker's id-name-email view and is
 * readable by any member. This one is Org Admin and above.
 *
 * No organization title: the route already names the organization, so the caller knows it.
 */
export type WireUserListItem = {
  userId: string
  organizationId: string | null
  firstName: string
  lastName: string
  email: string
  role: string
  status: string
}

/**
 * One row of a finished CSV import.
 *
 * `temporaryPassword` is populated only for a created row and `error` only for a rejected one, and
 * `email` is nullable because a row can be rejected for having no email to report.
 */
export type WireUserImportRow = {
  rowNumber: number
  email: string | null
  outcome: string
  error: string | null
  temporaryPassword: string | null
}

/** `POST /organizations/{id}/users/import`. */
export type WireUserImportResult = {
  createdCount: number
  rejectedCount: number
  rows: readonly WireUserImportRow[]
}

/** `GET /organizations/{id}/boards`. */
export type WireBoardListItem = {
  boardId: string
  organizationId: string
  name: string
  allowUserStatusUpdate: boolean
  swimlaneCount: number
  ideaCount: number
  description: string | null
  createdAtUtc: string
  /** Null when the board predates creator tracking or its creator no longer resolves. */
  createdBy: { userId: string; displayName: string } | null
  canEdit: boolean
  /** One per swimlane, in swimlane order, zero-count lanes included. */
  laneCounts: readonly WireBoardLaneCount[]
  /** At most three, most-used first. */
  topTags: readonly { name: string; ideaCount: number; color: string }[]
  tagCount: number
  isArchived: boolean
  archivedAtUtc: string | null
  keyPrefix: string | null
  sprintsEnabled: boolean
  ideaFeaturesEnabled: boolean
  /** The number the next item key takes; `1` means no key has been issued (slice 292). */
  nextItemNumber: number
  hasReferenceLane: boolean
  /** The non-archived boards with a lane that references this one. */
  referencedByBoardIds: readonly string[]
  visibility: WireBoardVisibility
}

/** Who can see a board (`contracts/boards.md` "Board access"). */
export type WireBoardVisibility = 'Organization' | 'Restricted'

export type WireBoardLaneCount = {
  statusId: string
  statusName: string
  statusColor: string
  order: number
  ideaCount: number
}

/** `GET /boards/{id}` — the lanes, in the order the board defines. */
export type WireBoardDetail = {
  boardId: string
  organizationId: string
  name: string
  allowUserStatusUpdate: boolean
  description: string | null
  swimlanes: readonly WireSwimlane[]
  isArchived: boolean
  keyPrefix: string | null
  sprintsEnabled: boolean
  ideaFeaturesEnabled: boolean
  nextItemNumber: number
  /** Idea type ids the board takes, in sort order; empty means every type. */
  allowedIdeaTypeIds: readonly string[]
  /** Whether this caller may change `allowedIdeaTypeIds`. */
  canSetAllowedIdeaTypes: boolean
  visibility: WireBoardVisibility
  /** Kept while the board is `Organization`, when they grant nothing. */
  accessUserIds: readonly string[]
  accessGroupIds: readonly string[]
  /** An Org Admin, or the creator while an active User or Org Admin; false on an archived board. */
  canManageAccess: boolean
}

export type WireSwimlane = {
  statusId: string
  statusName: string
  statusColor: string
  order: number
  statusIsDeleted: boolean
  isFinal: boolean
  referencesBoardId: string | null
  autoCreateTask: boolean
}

/** `GET /organizations/{id}/statuses`. */
export type WireStatus = {
  statusId: string
  organizationId: string
  name: string
  color: string
  sortOrder: number
  isDeleted: boolean
}

/**
 * `GET /organizations/{id}/idea-types`. The archived ones are already excluded by default.
 *
 * `fieldMode` is `AllActiveFields` or `Curated` (`SPEC/30-Contracts.md` "Idea-Type Field
 * Contracts"), and `fields` carries the curated selection — empty for an `AllActiveFields` type,
 * which shows every active field in the organization instead of a chosen subset.
 *
 * `effectiveFields` is what the mode resolves to — the fields an idea of this type shows, in form
 * order, with this type's required flags — as the API's own rule decides it.
 */
export type WireIdeaType = {
  ideaTypeId: string
  name: string
  fieldMode: string
  fields: readonly { fieldDefinitionId: string; displayOrder: number; isRequired: boolean }[]
  /**
   * The attached fieldsets, in attach order (`contracts/idea-type-fields.md` "Additive response
   * keys"). Typed optional so a response from before the keys shipped still reads as none.
   */
  fieldsetIds?: readonly string[]
  fieldsets?: readonly { id: string; name: string }[]
  effectiveFields: readonly WireEffectiveField[]
}

/** One of a type's effective fields. `options` is empty unless it is a Dropdown or MultiSelect. */
export type WireEffectiveField = {
  fieldDefinitionId: string
  name: string
  fieldType: string
  isRequired: boolean
  options: readonly { optionId: string; label: string; isArchived?: true }[]
  /** Where the field came from: mapped directly, or supplied by an attached fieldset. */
  source?: { kind: 'field' } | { kind: 'fieldset'; fieldsetId: string; fieldsetName: string }
}

/**
 * One of an idea's own fields on its detail: the effective field plus `value` in the form the write
 * takes (`true`/`false`, option ids, `YYYY-MM-DD`), or `null` when unset. An option the idea still
 * stores but the field no longer offers is listed with `isArchived`.
 */
export type WireIdeaFormField = WireEffectiveField & { value: string | null }

/**
 * `GET /organizations/{id}/field-definitions`.
 *
 * No "used by" — a field does not know which idea types selected it, only the other way round. The
 * settings screen renders that column by joining the idea-type catalog, which is the direction the
 * mapping actually runs.
 */
export type WireFieldDefinition = {
  fieldDefinitionId: string
  name: string
  fieldType: string
  isRequired: boolean
  displayOrder: number
  options: readonly { optionId: string; label: string; displayOrder: number }[]
}

/**
 * `GET /organizations/{id}/field-definitions/{id}`, for the screen that edits one.
 *
 * Wider than the list item because `PUT` on the same path is a full replace — including
 * `options`, whose ids carry the identity of every idea value already referencing them. A body
 * without them does not leave the options alone; it deletes them.
 */
export type WireFieldDefinitionDetail = {
  fieldDefinitionId: string
  organizationId: string
  name: string
  description: string | null
  fieldType: string
  isRequired: boolean
  displayOrder: number
  options: readonly { optionId: string; label: string; displayOrder: number }[]
}

/** `GET /organizations/{id}/fieldsets` and `…/fieldsets/{id}` (`contracts/fieldsets.md`). */
export type WireFieldset = {
  fieldsetId: string
  organizationId: string
  name: string
  description: string | null
  displayOrder: number
  usedByIdeaTypeCount: number
  fields: readonly {
    fieldDefinitionId: string
    name: string
    fieldType: string
    isActive: boolean
    displayOrder: number
  }[]
}

/** `GET /organizations/{id}/business-impacts`, same default. */
export type WireBusinessImpact = {
  businessImpactId: string
  name: string
}

export type WireIdeaAssignee = {
  userId: string
  firstName: string
  lastName: string
  displayName: string
  isActive: boolean
}

/**
 * One comment as the idea detail embeds it.
 *
 * `author` is nullable on the API's own DTO: `comments.author_user_id` is `NOT NULL` but carries no
 * foreign key and the schema is frozen at S0.2, so nothing structurally guarantees the row. A
 * deactivated commenter is *not* this case — they still come back named, with `isActive` false.
 */
export type WireIdeaComment = {
  commentId: string
  author: WireIdeaAssignee | null
  body: string
  createdAtUtc: string
}

/**
 * `GET /ideas/{id}`, which `PUT /ideas/{id}` also answers.
 *
 * There is no `reference` here and no column behind one. See `IdeaDetail` in `lib/types.ts`.
 */
export type WireIdeaDetail = {
  ideaId: string
  boardId: string | null
  title: string
  problem: string | null
  proposedSolutions: readonly string[]
  impactRationale: string | null
  description: string | null
  priority: string | null
  ideaTypeId: string
  ideaTypeName: string
  businessImpactId: string
  businessImpactName: string
  dueDate: string | null
  assignees: readonly WireIdeaAssignee[]
  tagNames: readonly string[]
  /** The same tags as `tagNames`, in the same order, with their colours. */
  tags: readonly WireIdeaTag[]
  statusId: string
  statusName: string
  /** Sent back on every save: `PUT` replaces the mentions, so leaving them out clears them. */
  mentions: readonly { email: string }[]
  comments: readonly WireIdeaComment[]
  /** Dropdown and MultiSelect values arrive as option labels, not ids. */
  fieldValues: readonly WireIdeaFieldValue[]
  /** The same fields for editing, resolved from the idea's type even when it is archived. */
  formFields: readonly WireIdeaFormField[]
  upvoteCount: number
  hasUpvoted: boolean
  commentCount: number
  /** Nullable for the same reason a comment's author is. */
  author: WireIdeaAssignee | null
  createdAtUtc: string
  /** The caller's own follow state, and how many follow (`contracts/following.md`). */
  isFollowing: boolean
  followerCount: number
  itemKey: string | null
  parentIdeaId: string | null
  /** The parent's `itemKey`; absent from a response that predates slice 298. */
  parentItemKey?: string | null
  taskCounts: WireTaskCounts | null
  blockedBy: readonly WireBlockedBy[]
  /** `[]` for a card with a parent (`contracts/metric-types.md`). */
  metrics: readonly WireIdeaMetric[]
}

/** One row of `GET /ideas/{id}/board-tasks`, in creation order. */
export type WireBoardTask = {
  ideaId: string
  itemKey: string | null
  title: string
  statusId: string
  statusName: string
  /** In a final lane of its own board. */
  isFinal: boolean
  assignees: readonly WireIdeaAssignee[]
  blockedBy: readonly WireBlockedBy[]
  autoCreated: boolean
}

/** Only on an item in a lane that references a board; `done` counts tasks in a final lane. */
export type WireTaskCounts = { total: number; done: number }

/** A blocker of an item; `isFinal` is true when it sits in a final lane of its board. */
export type WireBlockedBy = { ideaId: string; itemKey: string | null; isFinal: boolean }

export type WireIdeaFieldValue = {
  fieldDefinitionId: string
  fieldName: string
  fieldType: string
  value: string
}

/** A tag as an idea carries it. */
export type WireIdeaTag = { tagId: string; name: string; color: string }

/**
 * `GET /organizations/{id}/tags/catalog` items, and what `POST …/tags` and `PUT /tags/{id}` answer.
 * `color` is upper-case `#RRGGBB`.
 */
export type WireTagItem = {
  tagId: string
  name: string
  color: string
  /** Live ideas carrying it, both phases. */
  ideaCount: number
  /** The boards those ideas are on, by name; archived ones included. */
  boards: readonly { boardId: string; name: string }[]
  createdAtUtc: string
  createdBy: { userId: string; displayName: string } | null
}

/** `POST /boards/{id}/ideas` answers more than this; the id is all the drawer needs. */
export type WireCreatedIdea = { ideaId: string }

/** `GET /boards/{id}/ideas` and `GET /organizations/{id}/ideas` items. */
export type WireIdeaListItem = {
  ideaId: string
  boardId: string | null
  title: string
  priority: string | null
  ideaTypeName: string
  businessImpactName: string
  assignees: readonly WireIdeaAssignee[]
  tagNames: readonly string[]
  /** The same tags as `tagNames`, in the same order, with their colours. */
  tags: readonly WireIdeaTag[]
  /** `Low`, `Medium` or `High`; optional in Discovery, so often null. */
  effort: string | null
  statusId: string
  statusName: string
  upvoteCount: number
  hasUpvoted: boolean
  commentCount: number
  authorUserId: string
  createdAtUtc: string
  itemKey: string | null
  parentIdeaId: string | null
  /** The parent's `itemKey`; absent from a response that predates slice 298. */
  parentItemKey?: string | null
  taskCounts: WireTaskCounts | null
  blockedBy: readonly WireBlockedBy[]
  /** The sprint the item is in; absent from a response that predates the field. */
  sprint?: { sprintId: string; name: string } | null
}

/** `GET /organizations/{id}/boards/pull-candidates` items. */
export type WirePullCandidate = {
  ideaId: string
  title: string
  authorUserId: string
  authorName: string
  boardId: string | null
  boardName: string | null
  statusId: string
  statusName: string
  phase: string
  tags: readonly string[]
  isMine: boolean
  priority: string | null
  upvoteCount: number
}

/**
 * A page of anything, plus the sort the API actually applied.
 *
 * Every list endpoint answers this envelope (`SPEC/30-Contracts.md` "Shared Data Rules"), so
 * `totalCount` is available without pulling a page — which is how a screen asks how many of
 * something there are without transferring any of it.
 */
export type WirePage<T> = {
  items: readonly T[]
  page: number
  pageSize: number
  totalCount: number
}

/** `GET /notifications` items (`contracts/notifications.md` "Notification Inbox Contracts"). */
export type WireNotification = {
  notificationId: string
  eventType: string
  ideaId: string
  /** The title when the event was written, not the idea's current one. */
  ideaTitle: string
  link: string
  actor: WireIdeaAssignee | null
  /** The new lane or delivery status as named when written; null for every other type. */
  statusName: string | null
  /** The idea's current board, not the one when written; null when it cannot be resolved. */
  boardName: string | null
  occurredAtUtc: string
  readAtUtc: string | null
}

/**
 * `GET /organizations/{id}/sprints`, and the header of `.../sprints/{sprintId}`.
 *
 * `startDate`/`endDate` are `YYYY-MM-DD`: the column is `@db.Date` and the Application layer hands
 * them over as plain day strings rather than instants, so there is no timezone to get wrong.
 *
 * `state` is `Planned`, `Active` or `Completed`, and it is what a sprint *is* — never derived from
 * the dates. Starting and completing are explicit actions
 * (`SPEC/20-feature-issues-and-delivery.md`), so a sprint whose window has passed is still `Active`
 * until somebody completes it.
 *
 * The detail response carries an `issues` array beside these fields. It is not written down here
 * because the sprint board reads its cards from `/delivery?sprintId=` instead — `getIssuesInSprint`
 * says why one of the two had to be picked.
 *
 * Not a `WirePage`: the sprint list is one of the few that answers a bare array.
 */
export type WireSprint = {
  sprintId: string
  name: string
  goal: string | null
  startDate: string
  endDate: string
  state: string
  issueCount: number
  doneCount: number
}

/**
 * `GET /organizations/{id}/delivery` — one Issue, as the sprint board and the backlog render it.
 *
 * An Issue is the same `ideas` row in its `Delivery` phase, so this is an idea list item plus the
 * delivery facets, and only the facets the delivery screens read are written down (see this file's
 * header). `effort` and `deliveryStatus` are nullable on the wire because the columns are nullable
 * for a Discovery idea — this route returns none of those, so in practice both are populated.
 *
 * **No `outcomeId`.** `SPEC/30-Contracts.md` "Delivery Contracts" says so outright: the Outcome and
 * Roadmap routes are Slice 2 and nothing here carries one. See `lib/data/delivery.ts`.
 *
 * `provenance.upvoteCountAtPromotion` is the snapshot taken at the gate, deliberately beside the
 * live `upvoteCount` rather than instead of it — "9 upvotes when we committed" is a different fact
 * from "9 upvotes now", and the backlog orders on the first.
 */
export type WireDeliveryCard = {
  ideaId: string
  boardId: string | null
  title: string
  authorUserId: string
  effort: string | null
  deliveryStatus: string | null
  sprint: { sprintId: string; name: string; startDate: string; endDate: string } | null
  assignees: readonly WireIdeaAssignee[]
  tags: readonly WireIdeaTag[]
  upvoteCount: number
  taskSummary: { done: number; total: number }
  provenance: {
    promotedAtUtc: string | null
    promotedByDisplayName: string | null
    upvoteCountAtPromotion: number | null
  }
}

/** `GET /ideas/{id}/tasks` items, in `sortOrder`. */
export type WireIssueTask = {
  taskId: string
  title: string
  assigneeUserId: string | null
  assignee: WireIdeaAssignee | null
  state: string
}

/** `GET /organizations/{id}/members` — the active members, for the owner and assignee pickers. */
export type WireMember = {
  userId: string
  firstName: string
  lastName: string
  email: string
  role: string
}

/**
 * A row of `GET /auth/view-as/candidates`.
 *
 * `selectable` is the server's own verdict on whether this row may be acted as. The client renders
 * it; it does not compute it.
 */
export type WireViewAsCandidate = {
  userId: string
  firstName: string
  lastName: string
  email: string
  role: string
  status: string
  organizationId: string
  organizationName: string
  selectable: boolean
}

/** `GET /ai-assist/availability`. A bare boolean by design. */
export type WireAiAssistAvailability = { available: boolean }

/** `GET /organizations/{id}/ai-assist/settings`. Never carries key material. */
export type WireAiAssistSettings = {
  aiAssistAvailable: boolean
  scopeStatement: string | null
}

/** `GET /ai-assist/prompt` — the active template, its two redirects, and the history. */
export type WireAiPromptSettings = {
  body: string
  outOfScopeRedirect: string
  conversationClosedRedirect: string
  version: number | null
  isBuiltInDefault: boolean
  versions: readonly {
    version: number
    createdAtUtc: string
    createdByUserId: string | null
    createdByDisplayName: string | null
    isActive: boolean
  }[]
}

export type WireAiUsageSummary = {
  organizationId: string
  organizationName: string
  calls: number
  inputTokens: number
  outputTokens: number
  cacheReadInputTokens: number
  cacheCreationInputTokens: number
  estimatedCost: number
}

/**
 * `GET /ai-assist/usage` and `GET /organizations/{id}/ai-assist/usage`. The single-organization
 * report answers the same envelope with at most one row, and the two ceiling fields null.
 */
export type WireAiUsageReport = {
  fromUtc: string
  toUtc: string
  organizations: readonly WireAiUsageSummary[]
  dailyTokenLimit: number | null
  tokensUsedToday: number | null
  totals: Omit<WireAiUsageSummary, 'organizationId' | 'organizationName'>
}

// Board References: metric types, Outcomes, board sprints (slice 260). Appended; numbers are JSON
// numbers and dates are `YYYY-MM-DD` strings, as `packages/application/src/*/models.ts` declares.

/** `GET/POST/PUT …/metric-types` items. */
export type WireMetricType = {
  metricTypeId: string
  organizationId: string
  name: string
  unit: string | null
  isArchived: boolean
}

/** `GET/PUT /ideas/{id}/metrics` items. */
export type WireIdeaMetric = {
  metricTypeId: string
  name: string
  unit: string | null
  isArchived: boolean
  projected: number | null
  realized: number | null
}

/** One Outcome's sum for an active metric type. */
export type WireMetricTotal = {
  metricTypeId: string
  name: string
  unit: string | null
  projected: number | null
  realized: number | null
}

/** A grouped top-level item on the Outcome detail and the roadmap. */
export type WireOutcomeIdea = {
  ideaId: string
  /** `<board keyPrefix>-<itemNumber>`; null without a prefix or a number. */
  itemKey: string | null
  title: string
  statusId: string
  effort: string | null
  assigneeUserIds: readonly string[]
  sprintId: string | null
  sprintStart: string | null
  sprintEnd: string | null
  metrics: readonly { metricTypeId: string; projected: number | null; realized: number | null }[]
}

/** An Outcome and its rollup: `GET …/outcomes` items. */
export type WireOutcome = {
  outcomeId: string
  organizationId: string
  name: string
  description: string | null
  targetStartDate: string
  targetEndDate: string
  ownerUserId: string | null
  sortOrder: number
  color: string
  ideaCount: number
  doneIdeaCount: number
  taskCount: number
  doneTaskCount: number
  sprintStart: string | null
  sprintEnd: string | null
  metricTotals: readonly WireMetricTotal[]
}

/** `GET …/outcomes/{outcomeId}`, and each entry of the roadmap. */
export type WireOutcomeDetail = WireOutcome & { ideas: readonly WireOutcomeIdea[] }

/** `GET …/outcomes`. */
export type WireOutcomePage = {
  items: readonly WireOutcome[]
  page: number
  pageSize: number
  totalCount: number
  sortBy: string
  sortDirection: string
}

/** `GET …/roadmap`. */
export type WireRoadmap = {
  outcomes: readonly WireOutcomeDetail[]
  ungrouped: readonly WireOutcomeIdea[]
}

/** A sign-in message, as its manager reads it (`contracts/login-messages.md` "Message body"). */
export type WireLoginMessage = {
  id: string
  organizationId: string | null
  title: string
  body: string
  display: 'Modal' | 'Banner'
  dismissalMode: 'EveryLogin' | 'DismissOnce' | 'AcknowledgeRequired'
  startsAtUtc: string
  endsAtUtc: string | null
  revision: number
  state: 'Scheduled' | 'Live' | 'Ended'
  /** `AcknowledgeRequired` only, for the current revision. */
  acknowledgedCount?: number
  audienceCount?: number
  createdAtUtc: string
  updatedAtUtc: string
}

/** `GET /login-messages/visible` items: what the desk shows this sign-in, in display order. */
export type WireVisibleLoginMessage = {
  id: string
  scope: 'System' | 'Organization'
  title: string
  body: string
  display: 'Modal' | 'Banner'
  dismissalMode: 'EveryLogin' | 'DismissOnce' | 'AcknowledgeRequired'
  revision: number
}

/** `GET /login-messages/{id}/acknowledgements`. */
export type WireLoginMessageAcknowledgements = WirePage<{
  userId: string
  name: string
  email: string
  organizationName: string | null
  acknowledgedAtUtc: string | null
}> & { acknowledgedCount: number; audienceCount: number }

/** `GET /organizations/{id}/groups` (`contracts/groups.md`). */
export type WireGroupListItem = {
  groupId: string
  organizationId: string
  name: string
  description: string | null
  memberCount: number
  /** Restricted boards naming the group, among those the caller can see. */
  boardCount: number
}

/** `GET /groups/{id}` and every group write's answer. */
export type WireGroupDetail = {
  groupId: string
  organizationId: string
  name: string
  description: string | null
  members: readonly {
    userId: string
    firstName: string
    lastName: string
    email: string
    role: string
    status: string
  }[]
  boards: readonly { boardId: string; name: string; isArchived: boolean }[]
  canManage: boolean
}
