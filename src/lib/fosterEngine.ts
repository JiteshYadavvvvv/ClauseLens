import { FOSTER_PLAYBOOKS, FOSTER_STAGES } from '../data/fosterPlaybooks'
import type {
  BlockerSeverity,
  BlockerTag,
  FosterMetrics,
  FosterPlaybook,
  FosterStage,
  PersistedFosterState,
  PersistedPlaybookProgress,
  ReadinessLevel,
  StageBreakdown,
} from '../types/foster'

const STORAGE_KEY = 'clauselens.foster.v1'

const BLOCKER_WEIGHTS: Record<BlockerSeverity, number> = {
  high: 14,
  medium: 8,
  low: 4,
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function getNextFosterStage(stage: FosterStage): FosterStage | null {
  const idx = FOSTER_STAGES.indexOf(stage)
  if (idx === -1 || idx >= FOSTER_STAGES.length - 1) {
    return null
  }
  return FOSTER_STAGES[idx + 1]
}

function deriveReadinessLevel(score: number): ReadinessLevel {
  if (score >= 85) {
    return 'exemplary'
  }
  if (score >= 65) {
    return 'ready'
  }
  if (score >= 35) {
    return 'emerging'
  }
  return 'not-ready'
}

export function evaluateFosterPlaybook(
  playbook: FosterPlaybook,
): FosterMetrics {
  const stageBreakdowns: StageBreakdown[] = FOSTER_STAGES.map((stage) => {
    const stageMilestones = playbook.milestones.filter((m) => m.stage === stage)
    const completedMilestones = stageMilestones.filter((m) => m.completed).length
    const totalMilestones = stageMilestones.length
    const completionRatio =
      totalMilestones > 0 ? completedMilestones / totalMilestones : 1

    const stageBlockers = playbook.blockers.filter(
      (b) => b.stage === stage && !b.resolved,
    )
    const openHighBlockers = stageBlockers.filter(
      (b) => b.severity === 'high',
    ).length

    const stageCheckIns = playbook.checkIns.filter((c) => c.stage === stage)
    const completedCheckIns = stageCheckIns.filter((c) => c.completed).length
    const totalCheckIns = stageCheckIns.length

    const checkInGate = totalCheckIns === 0 || completedCheckIns > 0
    const stageReady =
      completionRatio >= 0.75 && checkInGate && openHighBlockers === 0

    return {
      stage,
      completedMilestones,
      totalMilestones,
      completionRatio: Math.round(completionRatio * 100) / 100,
      openBlockers: stageBlockers.length,
      completedCheckIns,
      totalCheckIns,
      stageReady,
    }
  })

  let totalWeight = 0
  let completedWeight = 0
  for (const milestone of playbook.milestones) {
    totalWeight += milestone.weight
    if (milestone.completed) {
      completedWeight += milestone.weight
    }
  }

  const milestoneProgress =
    totalWeight > 0 ? Math.round((completedWeight / totalWeight) * 100) : 0

  const totalCheckIns = playbook.checkIns.length
  const completedCheckIns = playbook.checkIns.filter((c) => c.completed).length
  const checkInScore =
    totalCheckIns > 0
      ? Math.round((completedCheckIns / totalCheckIns) * 100)
      : 100

  const currentIndex = FOSTER_STAGES.indexOf(playbook.currentStage)
  const openBlockers = playbook.blockers.filter((b) => !b.resolved)
  const activeStageBlockers = openBlockers.filter(
    (b) => FOSTER_STAGES.indexOf(b.stage) <= currentIndex,
  )
  const rawBlockerPenalty = activeStageBlockers.reduce(
    (sum, blocker) => sum + BLOCKER_WEIGHTS[blocker.severity],
    0,
  )
  const blockerPenalty = Math.min(35, rawBlockerPenalty)

  const currentBreakdown = stageBreakdowns[Math.max(0, currentIndex)]
  const stagePositionBonus =
    currentIndex > 0 ? (currentIndex / (FOSTER_STAGES.length - 1)) * 18 : 0

  const momentumScore = Math.round(
    clamp(
      milestoneProgress * 0.65 +
        checkInScore * 0.25 +
        stagePositionBonus +
        currentBreakdown.completionRatio * 15 -
        blockerPenalty * 0.6,
      0,
      100,
    ),
  )
  const currentStageCheckInRatio =
    currentBreakdown.totalCheckIns > 0
      ? currentBreakdown.completedCheckIns / currentBreakdown.totalCheckIns
      : 1
  const currentHighBlockers = playbook.blockers.filter(
    (b) => b.stage === playbook.currentStage && !b.resolved && b.severity === 'high',
  ).length

  const readinessScore = Math.round(
    clamp(
      currentBreakdown.completionRatio * 68 +
        currentStageCheckInRatio * 22 +
        (currentHighBlockers === 0 ? 10 : 0) -
        currentBreakdown.openBlockers * 6,
      0,
      100,
    ),
  )

  const nextStage = getNextFosterStage(playbook.currentStage)
  const readyForNextStage = Boolean(nextStage && currentBreakdown.stageReady)

  let recommendedStage: FosterStage = playbook.currentStage
  for (let i = 0; i < stageBreakdowns.length; i += 1) {
    if (stageBreakdowns[i].stageReady && i + 1 < FOSTER_STAGES.length) {
      recommendedStage = FOSTER_STAGES[i + 1]
    } else {
      break
    }
  }

  return {
    playbookId: playbook.id,
    playbookName: playbook.name,
    currentStage: playbook.currentStage,
    recommendedStage,
    momentumScore,
    readinessScore,
    readinessLevel: deriveReadinessLevel(readinessScore),
    readyForNextStage,
    nextStage,
    milestoneProgress,
    checkInScore,
    blockerPenalty,
    openBlockersCount: openBlockers.length,
    stageBreakdowns,
  }
}

export function toggleMilestone(
  playbook: FosterPlaybook,
  milestoneId: string,
): FosterPlaybook {
  return {
    ...playbook,
    milestones: playbook.milestones.map((item) =>
      item.id === milestoneId ? { ...item, completed: !item.completed } : item,
    ),
  }
}

export function toggleBlocker(
  playbook: FosterPlaybook,
  blockerId: string,
): FosterPlaybook {
  return {
    ...playbook,
    blockers: playbook.blockers.map((item) =>
      item.id === blockerId ? { ...item, resolved: !item.resolved } : item,
    ),
  }
}

export function addBlocker(
  playbook: FosterPlaybook,
  input: Omit<BlockerTag, 'id' | 'resolved'>,
): FosterPlaybook {
  const id = `${playbook.id}-custom-${Date.now().toString(36)}`
  const nextBlocker: BlockerTag = {
    ...input,
    id,
    resolved: false,
  }
  return {
    ...playbook,
    blockers: [...playbook.blockers, nextBlocker],
  }
}

export function toggleCheckIn(
  playbook: FosterPlaybook,
  checkInId: string,
): FosterPlaybook {
  const now = new Date().toISOString()
  return {
    ...playbook,
    checkIns: playbook.checkIns.map((item) => {
      if (item.id !== checkInId) {
        return item
      }
      const nextCompleted = !item.completed
      return {
        ...item,
        completed: nextCompleted,
        lastCheckInAt: nextCompleted ? now : item.lastCheckInAt,
      }
    }),
  }
}

export function setPlaybookStage(
  playbook: FosterPlaybook,
  stage: FosterStage,
): FosterPlaybook {
  return {
    ...playbook,
    currentStage: stage,
  }
}

export function advanceStage(playbook: FosterPlaybook): FosterPlaybook {
  const nextStage = getNextFosterStage(playbook.currentStage)
  if (!nextStage) {
    return playbook
  }
  return {
    ...playbook,
    currentStage: nextStage,
  }
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      return window.localStorage
    }
  } catch {
    return null
  }
  return null
}

function extractPlaybookProgress(
  playbook: FosterPlaybook,
  templateIds: Set<string>,
): PersistedPlaybookProgress {
  const checkInTimestamps: Record<string, string> = {}
  for (const checkIn of playbook.checkIns) {
    if (checkIn.lastCheckInAt) {
      checkInTimestamps[checkIn.id] = checkIn.lastCheckInAt
    }
  }

  return {
    currentStage: playbook.currentStage,
    completedMilestoneIds: playbook.milestones
      .filter((m) => m.completed)
      .map((m) => m.id),
    resolvedBlockerIds: playbook.blockers
      .filter((b) => b.resolved)
      .map((b) => b.id),
    completedCheckInIds: playbook.checkIns
      .filter((c) => c.completed)
      .map((c) => c.id),
    checkInTimestamps,
    customBlockers: playbook.blockers.filter((b) => !templateIds.has(b.id)),
    updatedAt: new Date().toISOString(),
  }
}

export function loadFosterState(): PersistedFosterState | null {
  const storage = getStorage()
  if (!storage) {
    return null
  }

  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<PersistedFosterState>
    if (
      typeof parsed.activePlaybookId !== 'string' ||
      !parsed.playbooks ||
      typeof parsed.playbooks !== 'object'
    ) {
      return null
    }
    return {
      activePlaybookId: parsed.activePlaybookId,
      playbooks: parsed.playbooks,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function saveFosterState(
  activePlaybookId: string,
  playbooks: FosterPlaybook[],
): PersistedFosterState {
  const templateById = new Map(
    FOSTER_PLAYBOOKS.map((item) => [
      item.id,
      new Set(item.blockers.map((b) => b.id)),
    ]),
  )

  const record: Record<string, PersistedPlaybookProgress> = {}
  for (const playbook of playbooks) {
    const templateBlockerIds = templateById.get(playbook.id) ?? new Set<string>()
    record[playbook.id] = extractPlaybookProgress(playbook, templateBlockerIds)
  }

  const state: PersistedFosterState = {
    activePlaybookId,
    playbooks: record,
    updatedAt: new Date().toISOString(),
  }

  const storage = getStorage()
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      return state
    }
  }

  return state
}

export function hydrateFosterPlaybooks(): {
  activePlaybookId: string
  playbooks: FosterPlaybook[]
} {
  const saved = loadFosterState()
  if (!saved) {
    return {
      activePlaybookId: FOSTER_PLAYBOOKS[0].id,
      playbooks: FOSTER_PLAYBOOKS.map((playbook) => ({
        ...playbook,
        milestones: playbook.milestones.map((m) => ({ ...m })),
        blockers: playbook.blockers.map((b) => ({ ...b })),
        checkIns: playbook.checkIns.map((c) => ({ ...c })),
      })),
    }
  }

  const playbooks = FOSTER_PLAYBOOKS.map((template) => {
    const progress = saved.playbooks[template.id]
    if (!progress) {
      return {
        ...template,
        milestones: template.milestones.map((m) => ({ ...m })),
        blockers: template.blockers.map((b) => ({ ...b })),
        checkIns: template.checkIns.map((c) => ({ ...c })),
      }
    }

    const completedMilestones = new Set(progress.completedMilestoneIds ?? [])
    const resolvedBlockers = new Set(progress.resolvedBlockerIds ?? [])
    const completedCheckIns = new Set(progress.completedCheckInIds ?? [])
    const timestamps = progress.checkInTimestamps ?? {}
    const customBlockers = Array.isArray(progress.customBlockers)
      ? progress.customBlockers
      : []

    return {
      ...template,
      currentStage: FOSTER_STAGES.includes(progress.currentStage)
        ? progress.currentStage
        : template.currentStage,
      milestones: template.milestones.map((m) => ({
        ...m,
        completed: completedMilestones.has(m.id),
      })),
      blockers: [
        ...template.blockers.map((b) => ({
          ...b,
          resolved: resolvedBlockers.has(b.id),
        })),
        ...customBlockers.map((b) => ({
          ...b,
          resolved: resolvedBlockers.has(b.id) || b.resolved,
        })),
      ],
      checkIns: template.checkIns.map((c) => ({
        ...c,
        completed: completedCheckIns.has(c.id),
        lastCheckInAt: timestamps[c.id] ?? c.lastCheckInAt,
      })),
    }
  })

  const validActive = playbooks.some((p) => p.id === saved.activePlaybookId)
    ? saved.activePlaybookId
    : playbooks[0].id

  return {
    activePlaybookId: validActive,
    playbooks,
  }
}

export function resetFosterPlaybook(playbookId: string): FosterPlaybook {
  const template =
    FOSTER_PLAYBOOKS.find((item) => item.id === playbookId) ??
    FOSTER_PLAYBOOKS[0]
  return {
    ...template,
    milestones: template.milestones.map((m) => ({ ...m })),
    blockers: template.blockers.map((b) => ({ ...b })),
    checkIns: template.checkIns.map((c) => ({ ...c })),
  }
}

export function clearFosterState(): void {
  const storage = getStorage()
  if (!storage) {
    return
  }
  try {
    storage.removeItem(STORAGE_KEY)
  } catch {
    return
  }
}
