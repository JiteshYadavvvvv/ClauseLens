export type FosterStage =
  | 'Discovery'
  | 'First PR'
  | 'Maintainer Track'
  | 'Core Steward'

export type BlockerSeverity = 'high' | 'medium' | 'low'

export type ReadinessLevel = 'not-ready' | 'emerging' | 'ready' | 'exemplary'

export interface MilestoneItem {
  id: string
  stage: FosterStage
  title: string
  description: string
  weight: number
  estimatedHours: number
  completed: boolean
}

export interface BlockerTag {
  id: string
  stage: FosterStage
  label: string
  severity: BlockerSeverity
  mitigation: string
  resolved: boolean
}

export interface MentorCheckInWindow {
  id: string
  stage: FosterStage
  title: string
  cadence: string
  windowHours: number
  prompt: string
  completed: boolean
  lastCheckInAt?: string
}

export interface FosterPlaybook {
  id: string
  name: string
  category: string
  repoSlug: string
  summary: string
  currentStage: FosterStage
  milestones: MilestoneItem[]
  blockers: BlockerTag[]
  checkIns: MentorCheckInWindow[]
}

export interface StageBreakdown {
  stage: FosterStage
  completedMilestones: number
  totalMilestones: number
  completionRatio: number
  openBlockers: number
  completedCheckIns: number
  totalCheckIns: number
  stageReady: boolean
}

export interface FosterMetrics {
  playbookId: string
  playbookName: string
  currentStage: FosterStage
  recommendedStage: FosterStage
  momentumScore: number
  readinessScore: number
  readinessLevel: ReadinessLevel
  readyForNextStage: boolean
  nextStage: FosterStage | null
  milestoneProgress: number
  checkInScore: number
  blockerPenalty: number
  openBlockersCount: number
  stageBreakdowns: StageBreakdown[]
}

export interface PersistedPlaybookProgress {
  currentStage: FosterStage
  completedMilestoneIds: string[]
  resolvedBlockerIds: string[]
  completedCheckInIds: string[]
  checkInTimestamps: Record<string, string>
  customBlockers: BlockerTag[]
  updatedAt: string
}

export interface PersistedFosterState {
  activePlaybookId: string
  playbooks: Record<string, PersistedPlaybookProgress>
  updatedAt: string
}

