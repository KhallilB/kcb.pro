import type {
  BriefSection,
  FieldSpec,
  Media,
  PhaseId,
  Project,
} from '../portfolio/domain/types'

export const PHASE_ORDER: PhaseId[] = ['try', 'watch', 'look', 'read']
export const PHASE_NAME: Record<PhaseId, string> = {
  try: 'Try',
  watch: 'Watch',
  look: 'Look',
  read: 'Read',
}

export interface Story {
  lead: string
  sections: BriefSection[]
  credit: string
}

export function phasesFor(project: {
  field?: FieldSpec
  media?: Media[]
  brief?: BriefSection[]
}): PhaseId[] {
  const available = {
    try: !!project.field && project.field.demo !== 'none',
    watch: project.media?.some((item) => item.kind === 'video'),
    look: project.media?.some((item) => item.kind === 'image'),
    read: !!project.brief?.length,
  }
  const phases = PHASE_ORDER.filter((phase) => available[phase])
  return phases.length ? phases : ['try']
}

export function storyFor(project: Project): Story {
  return {
    lead: project.about,
    sections: project.brief,
    credit: `${project.role} · ${project.stack.join(', ')}`,
  }
}
