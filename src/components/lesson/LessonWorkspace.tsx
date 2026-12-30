import { useState } from 'react'
import {
  Bookmark,
  Download,
  FileText,
  MessageSquare,
  Star,
  Trash2,
} from 'lucide-react'
import { CourseReviewsPanel } from '@/components/lesson/CourseReviewsPanel'
import { LessonComments } from '@/components/lesson/LessonComments'
import { useSessionUser } from '@/context/AuthContext'
import { useFeedback } from '@/context/FeedbackContext'
import { cn } from '@/lib/cn'
import type { Course } from '@/types'

export type WorkspaceTab = 'overview' | 'reviews' | 'discussion' | 'notes'

export type LessonNote = { id: string; time: string; text: string }
export type DiscussionReply = {
  id: string
  author: string
  initials: string
  role: string
  text: string
  createdAt: number
  likes: number
  liked: boolean
  disliked: boolean
}

export type DiscussionPost = {
  id: string
  author: string
  initials: string
  role: string
  text: string
  when: string
  createdAt?: number
  likes?: number
  liked?: boolean
  disliked?: boolean
  replies?: DiscussionReply[]
}

const tabs: { value: WorkspaceTab; label: string; Icon: typeof FileText }[] = [
  { value: 'overview', label: 'Visão geral', Icon: FileText },
  { value: 'reviews', label: 'Avaliações', Icon: Star },
  { value: 'discussion', label: 'Comentários', Icon: MessageSquare },
  { value: 'notes', label: 'Anotações', Icon: Bookmark },
]

type LessonWorkspaceProps = {
  course: Course
  tab: WorkspaceTab
  onTabChange: (tab: WorkspaceTab) => void
  notes: LessonNote[]
  onAddNote: (text: string) => void
  onDeleteNote: (id: string) => void
  posts: DiscussionPost[]
  onPostsChange: (posts: DiscussionPost[]) => void
  currentClock: string
  /** Simulação da gestão: comentários e avaliações só para consulta. */
  readOnly?: boolean
}

export function LessonWorkspace({
  course,
  tab,
  onTabChange,
  notes,
  onAddNote,
  onDeleteNote,
  posts,
  onPostsChange,
  currentClock,
  readOnly = false,
}: LessonWorkspaceProps) {
  const { showToast } = useFeedback()
  const user = useSessionUser()
  const [noteDraft, setNoteDraft] = useState('')

  return (
    <div className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-4 shadow-xl max-sm:gap-5 max-sm:pt-2 sm:p-6">
      <div className="flex items-center overflow-x-auto max-sm:-mx-2 sm:gap-2 border-b border-line pb-1" role="tablist">
        {tabs.map(({ value, label, Icon }) => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => onTabChange(value)}
            className={cn(
              'flex items-center gap-2 rounded-t-lg border-b-2 px-4 py-2.5 font-display text-sm whitespace-nowrap transition-all max-sm:relative max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-1 max-sm:px-0.5 max-sm:text-[11px]',
              tab === value ? 'border-accent font-semibold text-accent' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            <Icon size={18} />
            <span>{label}</span>
            {value === 'notes' && notes.length ? (
              <span className="rounded-full bg-fill px-1.5 text-[10px] text-muted max-sm:absolute max-sm:top-1 max-sm:left-[calc(50%+0.5rem)]">{notes.length}</span>
            ) : null}
            {value === 'discussion' && posts.length ? (
              <span className="rounded-full bg-fill px-1.5 text-[10px] text-muted max-sm:absolute max-sm:top-1 max-sm:left-[calc(50%+0.5rem)]">{posts.length}</span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-lg font-bold text-ink">Resumo</h2>
            <p className="text-sm leading-relaxed text-muted sm:text-base">{course.description || 'Este curso ainda não tem descrição.'}</p>
          </div>
        </div>
      ) : null}

      {tab === 'reviews' ? <CourseReviewsPanel courseId={course.id} readOnly={readOnly} /> : null}

      {tab === 'discussion' ? <LessonComments posts={posts} onChange={onPostsChange} readOnly={readOnly} /> : null}

      {tab === 'notes' ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-ink">Minhas anotações</h3>
            <button
              type="button"
              onClick={() => {
                if (!notes.length) {
                  showToast('Você ainda não tem anotações nesta aula.')
                  return
                }
                const content = notes.map((note) => `[${note.time}] ${note.text}`).join('\n')
                const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
                const url = URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = url
                link.download = `anotacoes-${course.id}.txt`
                link.click()
                URL.revokeObjectURL(url)
              }}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-fill px-3 py-1.5 font-display text-xs font-semibold text-ink hover:brightness-110 max-sm:h-10"
            >
              <Download size={16} className="text-accent" /> Exportar
            </button>
          </div>
          <div className="rounded-xl border border-line bg-elevated p-4">
            <div className="mb-2 flex items-center gap-2 font-display text-[11px] font-semibold text-accent">
              <Bookmark size={14} /> Marcar em {currentClock}
            </div>
            <textarea
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              placeholder="Registre um ponto importante desta aula..."
              rows={2}
              className="w-full resize-y rounded-lg border border-line bg-surface p-3 text-sm text-ink placeholder:text-muted focus:border-accent/60 focus:outline-none"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                disabled={!noteDraft.trim()}
                onClick={() => {
                  onAddNote(noteDraft.trim())
                  setNoteDraft('')
                }}
                className="rounded-lg bg-accent px-4 py-2 font-display max-sm:h-11 max-sm:w-full text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-strong disabled:opacity-70"
              >
                Salvar anotação
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {notes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
                Nenhuma anotação ainda. As notas ficam salvas neste dispositivo.
              </p>
            ) : null}
            {notes.map((note) => (
              <div key={note.id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-elevated p-4">
                <div className="flex min-w-0 gap-3">
                  <span className="shrink-0 rounded bg-accent/15 px-2 py-0.5 font-display text-[11px] font-bold text-accent">
                    {note.time}
                  </span>
                  <p className="text-sm leading-relaxed text-ink/90">{note.text}</p>
                </div>
                <button
                  type="button"
                  title="Excluir nota"
                  onClick={() => onDeleteNote(note.id)}
                  className="shrink-0 rounded-lg p-1.5 text-muted max-sm:-m-2 max-sm:p-3 transition-colors hover:bg-fill hover:text-danger"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <p className="sr-only">Conectado como {user.name}</p>
    </div>
  )
}
