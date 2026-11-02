/**
 * Wire shape in, view shape out.
 *
 * The reconciliation the layer boundary forces (`lib/types.ts` says why) lives here and only here,
 * so a screen never sees a `statusColor` where it expects a `color`, and a rename on the API side
 * is a change to one file rather than to thirty components.
 *
 * Everything in this module is a pure function of its argument — no fetch, no request, no
 * identity — which is what makes it testable without a server.
 */

import { DELIVERY_STATUSES, relativeTime } from '../display'
import { roleLabel } from '../roles'
import type {
  BoardLane,
  BoardOverview,
  BoardTask,
  Comment,
  CurrentUser,
  Effort,
  FieldDefinition,
  Fieldset,
  GroupDetail,
  GroupOverview,
  Idea,
  IdeaDetail,
  IdeaFormField,
  IdeaMetric,
  IdeaType,
  ImportOutcome,
  InboxItem,
  Issue,
  IssueTask,
  IssueTaskState,
  Member,
  MemberOption,
  MetricTotal,
  MetricType,
  NotificationEventType,
  Organization,
  OutcomeIdea,
  OutcomeRoadmap,
  OutcomeSummary,
  OutcomeSummaryPage,
  OutcomeWithIdeas,
  Person,
  PersonRef,
  Priority,
  Profile,
  PullCandidate,
  Role,
  Sprint,
  SprintState,
  Status,
  TagOverview,
  TagRef,
  ViewingAs,
} from '../types'
import type {
  WireBlockedBy,
  WireBoardListItem,
  WireBoardTask,
  WireCurrentUser,
  WireDeliveryCard,
  WireEffectiveField,
  WireFieldDefinition,
  WireFieldset,
  WireGroupDetail,
  WireGroupListItem,
  WireIdeaAssignee,
  WireIdeaComment,
  WireIdeaDetail,
  WireIdeaListItem,
  WireIdeaMetric,
  WireIdeaTag,
  WireIdeaType,
  WireIssueTask,
  WireMember,
  WireMetricTotal,
  WireMetricType,
  WireNotification,
  WireOrganizationListItem,
  WireOutcome,
  WireOutcomeDetail,
  WireOutcomeIdea,
  WireOutcomePage,
  WirePullCandidate,
  WireRoadmap,
  WireSprint,
  WireStatus,
  WireSwimlane,
  WireTagItem,
  WireUserImportResult,
  WireUserListItem,
  WireViewingAs,
} from './wire'

const ROLES: readonly Role[] = ['SiteAdmin', 'OrgAdmin', 'User', 'ReadOnly']
const PRIORITIES: readonly Priority[] = ['Low', 'Medium', 'High', 'Critical']
const EFFORTS: readonly Effort[] = ['Low', 'Medium', 'High']
const SPRINT_STATES: readonly SprintState[] = ['Planned', 'Active', 'Completed']

/**
 * The wire spells role and priority as free strings. Narrowing them here rather than casting
 * means an unrecognised value fails at the boundary with the value in the message, instead of
 * reaching a `Record<Priority, string>` lookup and rendering `undefined` three components later.
 */
function toRole(value: string): Role {
  const role = ROLES.find((candidate) => candidate === value)
  if (!role) throw new Error(`The API returned an unknown role: ${value}`)
  return role
}

function toPriority(value: string | null): Priority | null {
  if (value === null) return null
  const priority = PRIORITIES.find((candidate) => candidate === value)
  if (!priority) throw new Error(`The API returned an unknown priority: ${value}`)
  return priority
}

/**
 * The wire spells a user's status as a free string too, and only two values are real: the domain
 * has `Active` and `Inactive` and nothing else (`SPEC/30-Contracts.md` — comp Q's "suspended" demo
 * account is `Inactive`). Narrowed here for the reason `toRole` is: a third value would otherwise
 * reach a badge that styles on equality and render as an ordinary outline with no sign anything
 * was wrong.
 */
function toUserStatus(value: string): 'Active' | 'Inactive' {
  if (value !== 'Active' && value !== 'Inactive') {
    throw new Error(`The API returned an unknown user status: ${value}`)
  }
  return value
}

/** First letter of each name, which is what the avatar renders. */
export function initialsOf(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

function toViewingAs(wire: WireViewingAs | null): ViewingAs | null {
  if (!wire) return null
  return {
    realUserId: wire.realUserId,
    realUserName: wire.realUserName,
    expiresAtUtc: wire.expiresAtUtc,
  }
}

/**
 * `GET /auth/me` into the principal every gated component reads.
 *
 * The organization's title rides on the payload (`SPEC/decisions.md` 2026-09-10), so this is a pure
 * rename and needs no second request. `null` means "belongs to no organization" — a Site Admin —
 * and nothing else, which is what lets the sidebar branch on it rather than guess.
 */
export function toCurrentUser(wire: WireCurrentUser): CurrentUser {
  const role = toRole(wire.role)
  return {
    userId: wire.userId,
    displayName: `${wire.firstName} ${wire.lastName}`.trim(),
    initials: initialsOf(wire.firstName, wire.lastName),
    role,
    roleLabel: roleLabel(role),
    organizationId: wire.organizationId,
    organizationName: wire.organizationTitle,
    viewingAs: toViewingAs(wire.viewingAs),
  }
}

/**
 * The same payload again, as the profile form's fields rather than as the principal.
 *
 * Untrimmed on purpose: these are what the form posts straight back to `PUT /auth/me`, and the API
 * trims on the way in (`SPEC/30-Contracts.md`). Trimming here as well would show a name the stored
 * one does not match if a trailing space ever reached the column.
 */
export function toProfile(wire: WireCurrentUser): Profile {
  return { firstName: wire.firstName, lastName: wire.lastName, email: wire.email }
}

/** A board's own lane, which carries the status's display fields inline. */
export function swimlaneToStatus(wire: WireSwimlane): BoardLane {
  return {
    id: wire.statusId,
    name: wire.statusName,
    color: wire.statusColor,
    isFinal: wire.isFinal,
    referencesBoardId: wire.referencesBoardId,
    autoCreateTask: wire.autoCreateTask,
  }
}

/**
 * A tenant, as the Site Admin's table lists it.
 *
 * City and state become comp P's single "Detroit, MI" cell here rather than in the row, so the two
 * nullable columns are reconciled once: either alone still reads as a location, and neither means
 * the cell is empty rather than showing a stray comma.
 */
export function toOrganization(wire: WireOrganizationListItem): Organization {
  return {
    id: wire.organizationId,
    name: wire.title,
    description: wire.description,
    location: [wire.city, wire.state].filter(Boolean).join(', ') || null,
    inviteCode: wire.inviteCode,
    isArchived: wire.isArchived,
  }
}

/**
 * An account on an administration list.
 *
 * `organizationName` is passed in rather than read off the payload because the listing does not
 * carry it — the route named the organization, so the API does not repeat it per row. Only the
 * cross-organization view has a name to supply, which is why the parameter is nullable rather than
 * required.
 */
export function toMember(wire: WireUserListItem, organizationName: string | null): Member {
  const role = toRole(wire.role)
  return {
    id: wire.userId,
    displayName: `${wire.firstName} ${wire.lastName}`.trim(),
    initials: initialsOf(wire.firstName, wire.lastName),
    email: wire.email,
    organizationId: wire.organizationId,
    organizationName,
    role,
    roleLabel: roleLabel(role),
    status: toUserStatus(wire.status),
  }
}

/**
 * A finished import, as comp P's outcome table reads it.
 *
 * The two nullable halves of a wire row collapse into one `detail` column here, chosen by the
 * outcome: a created row shows the temporary password it generated, a rejected one shows why. The
 * fallbacks are not defensive — a row can genuinely be rejected before an email was parsed out of
 * it, and the table still has to name the row number that failed.
 */
export function toImportOutcome(wire: WireUserImportResult): ImportOutcome {
  return {
    created: wire.createdCount,
    rejected: wire.rejectedCount,
    rows: wire.rows.map((row) => {
      const created = row.outcome === 'created'
      return {
        row: row.rowNumber,
        email: row.email ?? '—',
        created,
        detail: (created ? row.temporaryPassword : row.error) ?? '',
      }
    }),
  }
}

/** The organization's status catalog, as the settings screens list it. */
export function toStatus(wire: WireStatus): Status {
  return { id: wire.statusId, name: wire.name, color: wire.color }
}

/**
 * An idea type as its settings row renders it.
 *
 * `Curated` is the only mode with a countable selection. `AllActiveFields` means the type shows
 * every active field in the organization, which is not a number this payload knows — and is not
 * zero, which is what `fields.length` would say. `null` is the distinction; `lib/types.ts` says why
 * the row needs it.
 */
export function toIdeaType(wire: WireIdeaType): IdeaType {
  return {
    id: wire.ideaTypeId,
    name: wire.name,
    curatedFieldCount: wire.fieldMode === 'Curated' ? wire.fields.length : null,
    fields: [...wire.fields]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((field) => ({
        fieldDefinitionId: field.fieldDefinitionId,
        isRequired: field.isRequired,
      })),
    fieldsets: (wire.fieldsets ?? []).map((set) => ({ id: set.id, name: set.name })),
  }
}

export function toFieldset(wire: WireFieldset): Fieldset {
  return {
    id: wire.fieldsetId,
    name: wire.name,
    description: wire.description,
    usedByIdeaTypeCount: wire.usedByIdeaTypeCount,
    fields: [...wire.fields]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((field) => ({
        id: field.fieldDefinitionId,
        name: field.name,
        fieldType: field.fieldType,
        isActive: field.isActive,
      })),
  }
}

/**
 * A field definition, plus the idea types that ask for it.
 *
 * The mapping is owned by the type, so the answer is assembled from the type catalog rather than
 * read off the field. A `Curated` type asks for exactly what it selected; an `AllActiveFields` one
 * asks for every active field there is, so it names itself against all of them — that is the rule
 * `SPEC/30-Contracts.md` states for the mode, and reading it as "selected nothing" would print an
 * empty cell for a type that in fact shows the field.
 */
export function toFieldDefinition(
  wire: WireFieldDefinition,
  ideaTypes: readonly WireIdeaType[],
): FieldDefinition {
  return {
    id: wire.fieldDefinitionId,
    name: wire.name,
    fieldType: wire.fieldType,
    required: wire.isRequired,
    usedBy: ideaTypes
      .filter(
        (type) =>
          type.fieldMode !== 'Curated' ||
          type.fields.some((field) => field.fieldDefinitionId === wire.fieldDefinitionId),
      )
      .map((type) => type.name),
  }
}

/**
 * The date as comp P writes it in the inspector byline: `Aug 15, 2026`.
 *
 * Fixed to UTC and to `en-US`, because the alternative is a date that renders one way on the server
 * and another in the reader's browser — a hydration mismatch — and a "created on" that silently
 * shifts a day for anyone west of Greenwich.
 */
const DATE = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

/** `GET /organizations/{id}/boards` into a card or row on the workspace Boards screen. */
export function toBoardOverview(wire: WireBoardListItem): BoardOverview {
  return {
    id: wire.boardId,
    name: wire.name,
    description: wire.description,
    ideaCount: wire.ideaCount,
    laneCount: wire.swimlaneCount,
    createdAtUtc: wire.createdAtUtc,
    createdOn: DATE.format(new Date(wire.createdAtUtc)),
    createdBy: wire.createdBy?.displayName ?? null,
    lanes: [...wire.laneCounts]
      .sort((a, b) => a.order - b.order)
      .map((lane) => ({
        id: lane.statusId,
        name: lane.statusName,
        color: lane.statusColor,
        ideaCount: lane.ideaCount,
      })),
    topTags: [...wire.topTags],
    tagCount: wire.tagCount,
    userStatusMoves: wire.allowUserStatusUpdate,
    isArchived: wire.isArchived,
    archivedOn: wire.archivedAtUtc ? DATE.format(new Date(wire.archivedAtUtc)) : null,
    keyPrefix: wire.keyPrefix,
    sprintsEnabled: wire.sprintsEnabled,
    ideaFeaturesEnabled: wire.ideaFeaturesEnabled,
    restricted: wire.visibility === 'Restricted',
    createdById: wire.createdBy?.userId ?? null,
    canEdit: wire.canEdit,
  }
}

function toPerson(wire: WireIdeaAssignee | null): Person | null {
  if (!wire) return null
  return {
    name: wire.displayName,
    initials: initialsOf(wire.firstName, wire.lastName),
  }
}

function toPersonRef(wire: WireIdeaAssignee): PersonRef {
  return {
    id: wire.userId,
    name: wire.displayName,
    initials: initialsOf(wire.firstName, wire.lastName),
  }
}

function toComment(wire: WireIdeaComment): Comment {
  return {
    id: wire.commentId,
    author: toPerson(wire.author),
    postedOn: DATE.format(new Date(wire.createdAtUtc)),
    body: wire.body,
  }
}

/** A custom field as the API resolved it for a type or an idea, into what the form renders. */
export function toIdeaFormField(wire: WireEffectiveField): IdeaFormField {
  return {
    id: wire.fieldDefinitionId,
    name: wire.name,
    fieldType: wire.fieldType,
    required: wire.isRequired,
    options: wire.options.map((option) => ({
      id: option.optionId,
      label: option.label,
      archived: option.isArchived === true,
    })),
  }
}

/**
 * `GET /ideas/{id}` into what the inspector renders.
 *
 * Built on `toIdea`'s shape rather than beside it, so a card and the panel it opens cannot disagree
 * about the same idea's priority, tag or assignee. The detail's extra fields are the prose, the
 * provenance and the thread — and no reference, which has no source; `lib/types.ts` says why.
 */
export function toIdeaDetail(wire: WireIdeaDetail): IdeaDetail {
  const assignee = wire.assignees[0]
  return {
    id: wire.ideaId,
    boardId: wire.boardId,
    statusId: wire.statusId,
    statusName: wire.statusName,
    title: wire.title,
    priority: toPriority(wire.priority),
    ideaType: wire.ideaTypeName,
    businessImpact: wire.businessImpactName,
    tag: wire.tagNames[0] ?? null,
    tags: wire.tags.map(toTagRef),
    assigneeInitials: assignee ? initialsOf(assignee.firstName, assignee.lastName) : null,
    assignees: wire.assignees.map(toPersonRef),
    upvotes: wire.upvoteCount,
    hasUpvoted: wire.hasUpvoted,
    effort: null,
    problem: wire.problem,
    proposedSolutions: [...wire.proposedSolutions],
    impactRationale: wire.impactRationale,
    description: wire.description,
    ideaTypeId: wire.ideaTypeId,
    businessImpactId: wire.businessImpactId,
    dueDate: wire.dueDate,
    authorUserId: wire.author?.userId ?? null,
    author: toPerson(wire.author),
    createdOn: DATE.format(new Date(wire.createdAtUtc)),
    mentionEmails: wire.mentions.map((mention) => mention.email),
    fieldValues: wire.fieldValues.map((field) => ({
      fieldDefinitionId: field.fieldDefinitionId,
      name: field.fieldName,
      fieldType: field.fieldType,
      value: field.value,
    })),
    formFields: wire.formFields.map((field) => ({
      ...toIdeaFormField(field),
      value: field.value ?? '',
    })),
    comments: wire.comments.map(toComment),
    isFollowing: wire.isFollowing,
    followerCount: wire.followerCount,
    metrics: wire.metrics.map(toIdeaMetric),
    ...toItemLinks(wire),
  }
}

/** The item key, parent, task rollup and blockers an idea list item and an idea detail share. */
function toItemLinks(
  wire: Pick<
    WireIdeaListItem,
    'itemKey' | 'parentIdeaId' | 'parentItemKey' | 'taskCounts' | 'blockedBy'
  >,
): Pick<Idea, 'itemKey' | 'parentIdeaId' | 'parentItemKey' | 'taskCounts' | 'blockedBy'> {
  return {
    itemKey: wire.itemKey,
    parentIdeaId: wire.parentIdeaId,
    ...(wire.parentItemKey !== undefined && { parentItemKey: wire.parentItemKey }),
    taskCounts: wire.taskCounts ? { ...wire.taskCounts } : null,
    blockedBy: wire.blockedBy.map((blocker: WireBlockedBy) => ({ ...blocker })),
  }
}

export function toPullCandidate(wire: WirePullCandidate): PullCandidate {
  return {
    id: wire.ideaId,
    title: wire.title,
    authorUserId: wire.authorUserId,
    authorName: wire.authorName,
    boardId: wire.boardId,
    boardName: wire.boardName,
    statusId: wire.statusId,
    statusName: wire.statusName,
    phase: wire.phase,
    tags: [...wire.tags],
    isMine: wire.isMine,
    priority: toPriority(wire.priority),
    upvotes: wire.upvoteCount,
  }
}

/** An inbox row, with its time made relative to `now` (injected, so it is testable). */
export function toInboxItem(wire: WireNotification, now: Date): InboxItem {
  return {
    id: wire.notificationId,
    eventType: wire.eventType as NotificationEventType,
    ideaId: wire.ideaId,
    ideaTitle: wire.ideaTitle,
    actor: toPerson(wire.actor),
    statusName: wire.statusName,
    boardName: wire.boardName,
    occurredAtUtc: wire.occurredAtUtc,
    when: relativeTime(new Date(wire.occurredAtUtc), now),
    unread: wire.readAtUtc === null,
  }
}

/**
 * A list item into a card.
 *
 * `assignees` is a list on the wire and one avatar on the card: comp Q's `.kcard` shows a single
 * assignee, so the first is taken rather than the card silently growing a row. `tagNames` is
 * narrowed the same way, to `null` when there are none — the fixture always had exactly one tag
 * and the real data frequently has none, which is why `Idea.tag` is nullable now.
 */
export function toIdea(wire: WireIdeaListItem): Idea {
  const assignee = wire.assignees[0]
  return {
    id: wire.ideaId,
    boardId: wire.boardId,
    authorUserId: wire.authorUserId,
    statusId: wire.statusId,
    statusName: wire.statusName,
    title: wire.title,
    priority: toPriority(wire.priority),
    ideaType: wire.ideaTypeName,
    businessImpact: wire.businessImpactName,
    tag: wire.tagNames[0] ?? null,
    tags: wire.tags.map(toTagRef),
    assigneeInitials: assignee ? initialsOf(assignee.firstName, assignee.lastName) : null,
    assignees: wire.assignees.map(toPersonRef),
    upvotes: wire.upvoteCount,
    hasUpvoted: wire.hasUpvoted,
    effort: EFFORTS.find((candidate) => candidate === wire.effort) ?? null,
    ...toItemLinks(wire),
    ...(wire.sprint !== undefined && {
      sprint: wire.sprint ? { id: wire.sprint.sprintId, name: wire.sprint.name } : null,
    }),
  }
}

export function toBoardTask(wire: WireBoardTask): BoardTask {
  return {
    id: wire.ideaId,
    itemKey: wire.itemKey,
    title: wire.title,
    statusId: wire.statusId,
    statusName: wire.statusName,
    isFinal: wire.isFinal,
    assignees: wire.assignees.map(toPersonRef),
    blockedBy: wire.blockedBy.map((blocker) => ({ ...blocker })),
    autoCreated: wire.autoCreated,
  }
}

export function toTagRef(wire: WireIdeaTag): TagRef {
  return { id: wire.tagId, name: wire.name, color: wire.color }
}

/** A catalog item into a Settings → Tags row; `organization` only on a Site Admin's roll-up. */
export function toTagOverview(
  wire: WireTagItem,
  organization: { id: string; name: string } | null = null,
): TagOverview {
  return {
    id: wire.tagId,
    name: wire.name,
    color: wire.color,
    ideaCount: wire.ideaCount,
    boards: wire.boards.map((board) => ({ id: board.boardId, name: board.name })),
    createdAtUtc: wire.createdAtUtc,
    createdOn: DATE.format(new Date(wire.createdAtUtc)),
    createdBy: wire.createdBy?.displayName ?? null,
    organization,
  }
}

/**
 * A sprint's window, as comp Q writes it: `18 Aug – 31 Aug 2026`.
 *
 * The year appears on the end alone, because a sprint that does not span a new year would otherwise
 * print it twice in one line. `en-GB` rather than the `en-US` `DATE` above for the same reason —
 * this is a range and `Aug 18, – Aug 31, 2026` does not read as one.
 *
 * The value arriving is a calendar day (`YYYY-MM-DD`), not an instant, so it is parsed as UTC
 * midnight and formatted in UTC. Handing the bare string to `new Date` would do the same thing
 * today and something else the moment a component reformats it locally — a sprint that starts a day
 * earlier for every reader west of Greenwich.
 */
const SPRINT_DAY = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
const SPRINT_DAY_YEAR = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function toSprintState(value: string): SprintState {
  const state = SPRINT_STATES.find((candidate) => candidate === value)
  if (!state) throw new Error(`The API returned an unknown sprint state: ${value}`)
  return state
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/**
 * The Sprint board's WINDOW: `10–24 SEP` within a month, `28 SEP – 5 OCT` across two. Read off the
 * `YYYY-MM-DD` strings rather than through `Date`, for the timezone reason `SPRINT_DAY` gives, and
 * spelled out rather than through `Intl`, whose `en-GB` short September is `Sept`.
 */
export function sprintWindow(startDate: string, endDate: string): string {
  const [, startMonth = '', startDay = ''] = startDate.split('-')
  const [, endMonth = '', endDay = ''] = endDate.split('-')
  const start = `${Number(startDay)}`
  const end = `${Number(endDay)} ${MONTHS[Number(endMonth) - 1] ?? ''}`
  return startMonth === endMonth && startDate.slice(0, 4) === endDate.slice(0, 4)
    ? `${start}–${end}`
    : `${start} ${MONTHS[Number(startMonth) - 1] ?? ''} – ${end}`
}

/** One sprint, with its window formatted for the header that renders it. */
export function toSprint(wire: WireSprint): Sprint {
  return {
    id: wire.sprintId,
    name: wire.name,
    goal: wire.goal,
    startsOn: SPRINT_DAY.format(new Date(`${wire.startDate}T00:00:00Z`)),
    endsOn: SPRINT_DAY_YEAR.format(new Date(`${wire.endDate}T00:00:00Z`)),
    startDate: wire.startDate,
    endDate: wire.endDate,
    window: sprintWindow(wire.startDate, wire.endDate),
    state: toSprintState(wire.state),
    issueCount: wire.issueCount,
    doneCount: wire.doneCount,
  }
}

/**
 * Effort and delivery status are nullable on the wire and cannot be null here.
 *
 * Both columns are nullable because a Discovery idea has neither, and `/delivery` returns no
 * Discovery items — the promotion gate requires an effort and sets `Pending` in the same write, so
 * a card missing either is data damage rather than an ordinary case to design a label for. Narrowed
 * with a throw for the reason `toRole` is: `deliveryStatusId: ''` would join no lane and the card
 * would simply not appear on the board, which is the silent failure this seam exists to avoid.
 */
function toEffort(value: string | null): Effort {
  const effort = EFFORTS.find((candidate) => candidate === value)
  if (!effort) throw new Error(`The API returned an Issue with no usable effort: ${value}`)
  return effort
}

function toDeliveryStatusId(value: string | null): string {
  const status = DELIVERY_STATUSES.find((candidate) => candidate.id === value)
  if (!status) throw new Error(`The API returned an Issue with no usable delivery status: ${value}`)
  return status.id
}

/**
 * One delivery card into the shape the sprint board, the backlog and the issue page render.
 *
 * `outcomeId` is hard `null` and is not read off the payload, because the card carries none: see
 * `lib/data/delivery.ts`.
 *
 * `upvotesAtPromotion` falls back to the live count only if the snapshot is missing, which the
 * promotion gate does not allow — the fallback is there so the backlog's sort has a number rather
 * than `null` if it ever is.
 */
export function toIssue(wire: WireDeliveryCard): Issue {
  const assignee = wire.assignees[0]
  return {
    id: wire.ideaId,
    title: wire.title,
    deliveryStatusId: toDeliveryStatusId(wire.deliveryStatus),
    sprintId: wire.sprint?.sprintId ?? null,
    outcomeId: null,
    effort: toEffort(wire.effort),
    assigneeInitials: assignee ? initialsOf(assignee.firstName, assignee.lastName) : null,
    upvotesAtPromotion: wire.provenance.upvoteCountAtPromotion ?? wire.upvoteCount,
    boardId: wire.boardId,
    authorUserId: wire.authorUserId,
    assignees: wire.assignees.map(toPersonRef),
    tags: wire.tags.map(toTagRef),
    sprint: wire.sprint
      ? {
          id: wire.sprint.sprintId,
          name: wire.sprint.name,
          window: sprintWindow(wire.sprint.startDate, wire.sprint.endDate),
        }
      : null,
    upvotes: wire.upvoteCount,
    taskSummary: wire.taskSummary,
    promotedOn: wire.provenance.promotedAtUtc
      ? DATE.format(new Date(wire.provenance.promotedAtUtc))
      : null,
    promotedBy: wire.provenance.promotedByDisplayName,
  }
}

const TASK_STATES: readonly IssueTaskState[] = ['NotStarted', 'InProgress', 'Done']

export function toIssueTask(wire: WireIssueTask): IssueTask {
  const state = TASK_STATES.find((candidate) => candidate === wire.state)
  if (!state) throw new Error(`The API returned an unknown task state: ${wire.state}`)
  return {
    id: wire.taskId,
    title: wire.title,
    state,
    assigneeUserId: wire.assigneeUserId,
    assigneeName: wire.assignee?.displayName ?? null,
  }
}

export function toMemberOption(wire: WireMember): MemberOption {
  return {
    id: wire.userId,
    name: `${wire.firstName} ${wire.lastName}`.trim(),
    role: toRole(wire.role),
  }
}

// Board References: metric types, Outcomes, the roadmap (slice 260). Appended.

export function toMetricType(wire: WireMetricType): MetricType {
  return { id: wire.metricTypeId, name: wire.name, unit: wire.unit, isArchived: wire.isArchived }
}

export function toIdeaMetric(wire: WireIdeaMetric): IdeaMetric {
  return {
    metricTypeId: wire.metricTypeId,
    name: wire.name,
    unit: wire.unit,
    isArchived: wire.isArchived,
    projected: wire.projected,
    realized: wire.realized,
  }
}

function toMetricTotal(wire: WireMetricTotal): MetricTotal {
  return {
    metricTypeId: wire.metricTypeId,
    name: wire.name,
    unit: wire.unit,
    projected: wire.projected,
    realized: wire.realized,
  }
}

function toOutcomeIdea(wire: WireOutcomeIdea): OutcomeIdea {
  return {
    id: wire.ideaId,
    itemKey: wire.itemKey,
    title: wire.title,
    statusId: wire.statusId,
    effort: EFFORTS.find((candidate) => candidate === wire.effort) ?? null,
    assigneeUserIds: [...wire.assigneeUserIds],
    sprintId: wire.sprintId,
    sprintStart: wire.sprintStart,
    sprintEnd: wire.sprintEnd,
    metrics: wire.metrics.map((metric) => ({ ...metric })),
  }
}

export function toOutcomeSummary(wire: WireOutcome): OutcomeSummary {
  return {
    id: wire.outcomeId,
    name: wire.name,
    description: wire.description,
    targetStartDate: wire.targetStartDate,
    targetEndDate: wire.targetEndDate,
    ownerUserId: wire.ownerUserId,
    sortOrder: wire.sortOrder,
    color: wire.color,
    ideaCount: wire.ideaCount,
    doneIdeaCount: wire.doneIdeaCount,
    taskCount: wire.taskCount,
    doneTaskCount: wire.doneTaskCount,
    sprintStart: wire.sprintStart,
    sprintEnd: wire.sprintEnd,
    metricTotals: wire.metricTotals.map(toMetricTotal),
  }
}

export function toOutcomeWithIdeas(wire: WireOutcomeDetail): OutcomeWithIdeas {
  return { ...toOutcomeSummary(wire), ideas: wire.ideas.map(toOutcomeIdea) }
}

export function toOutcomePage(wire: WireOutcomePage): OutcomeSummaryPage {
  return {
    outcomes: wire.items.map(toOutcomeSummary),
    page: wire.page,
    pageSize: wire.pageSize,
    totalCount: wire.totalCount,
  }
}

export function toOutcomeRoadmap(wire: WireRoadmap): OutcomeRoadmap {
  return {
    outcomes: wire.outcomes.map(toOutcomeWithIdeas),
    ungrouped: wire.ungrouped.map(toOutcomeIdea),
  }
}

// Groups (slice 355). Appended.

export function toGroupOverview(wire: WireGroupListItem): GroupOverview {
  return {
    id: wire.groupId,
    name: wire.name,
    description: wire.description,
    memberCount: wire.memberCount,
    boardCount: wire.boardCount,
  }
}

export function toGroupDetail(wire: WireGroupDetail): GroupDetail {
  return {
    id: wire.groupId,
    name: wire.name,
    description: wire.description,
    memberCount: wire.members.length,
    boardCount: wire.boards.length,
    members: wire.members.map((member) => {
      const role = toRole(member.role)
      return {
        id: member.userId,
        name: `${member.firstName} ${member.lastName}`.trim(),
        email: member.email,
        role,
        roleLabel: roleLabel(role),
        active: toUserStatus(member.status) === 'Active',
      }
    }),
    boards: wire.boards.map((board) => ({
      id: board.boardId,
      name: board.name,
      isArchived: board.isArchived,
    })),
    canManage: wire.canManage,
  }
}
