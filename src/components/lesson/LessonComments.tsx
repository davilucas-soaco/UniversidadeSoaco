import { useState } from 'react'
import { ChevronDown, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { useSessionUser } from '@/context/AuthContext'
import { cn } from '@/lib/cn'
import type { DiscussionPost, DiscussionReply } from '@/components/lesson/LessonWorkspace'

type Reaction = 'like' | 'dislike'

function relativeTime(createdAt?: number, fallback = '') {
  if (!createdAt) return fallback
  const minutes = Math.round((Date.now() - createdAt) / 60000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  const days = Math.round(hours / 24)
  if (days < 30) return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
  const months = Math.round(days / 30)
  if (months < 12) return `há ${months} ${months === 1 ? 'mês' : 'meses'}`
  const years = Math.round(months / 12)
  return `há ${years} ${years === 1 ? 'ano' : 'anos'}`
}

function applyReaction<T extends { likes?: number; liked?: boolean; disliked?: boolean }>(item: T, reaction: Reaction): T {
  const liked = Boolean(item.liked)
  const disliked = Boolean(item.disliked)
  let likes = item.likes ?? 0
  if (reaction === 'like') {
    if (liked) return { ...item, liked: false, likes: Math.max(0, likes - 1) }
    if (disliked) return { ...item, liked: true, disliked: false, likes: likes + 1 }
    return { ...item, liked: true, likes: likes + 1 }
  }
  if (disliked) return { ...item, disliked: false }
  if (liked) return { ...item, liked: false, disliked: true, likes: Math.max(0, likes - 1) }
  return { ...item, disliked: true }
}

function Composer({
  placeholder,
  submitLabel,
  autoFocus,
  onSubmit,
  onCancel,
}: {
  placeholder: string
  submitLabel: string
  autoFocus?: boolean
  onSubmit: (text: string) => void
  onCancel?: () => void
}) {
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(Boolean(autoFocus))
  const canSend = value.trim().length > 0

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (!canSend) return
        onSubmit(value.trim())
        setValue('')
        setOpen(false)
      }}
    >
      <input
        value={value}
        autoFocus={autoFocus}
        onFocus={() => setOpen(true)}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        className="w-full border-b border-line bg-transparent py-2 text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none"
      />
      {open ? (
        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setValue('')
              setOpen(false)
              onCancel?.()
            }}
            className="rounded-full px-3 py-1.5 text-xs text-muted max-sm:h-10 max-sm:px-4 hover:bg-fill hover:text-ink"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!canSend}
            className="rounded-full bg-accent px-3 py-1.5 text-xs max-sm:h-10 max-sm:px-5 text-accent-ink hover:bg-accent-strong disabled:opacity-70"
          >
            {submitLabel}
          </button>
        </div>
      ) : null}
    </form>
  )
}

function Actions({
  likes,
  liked,
  disliked,
  mine,
  onLike,
  onDislike,
  onReply,
  onDelete,
}: {
  likes: number
  liked: boolean
  disliked: boolean
  mine: boolean
  onLike: () => void
  onDislike: () => void
  onReply?: () => void
  onDelete?: () => void
}) {
  const button = 'inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:bg-fill hover:text-ink max-sm:h-10 max-sm:min-w-10 max-sm:justify-center'
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1 max-sm:-ml-2.5">
      <button type="button" aria-pressed={liked} aria-label="Curtir" onClick={onLike} className={cn(button, liked && 'text-ink')}>
        <ThumbsUp size={14} fill={liked ? 'currentColor' : 'none'} />
        {likes > 0 ? <span>{likes}</span> : null}
      </button>
      <button type="button" aria-pressed={disliked} aria-label="Não curtir" onClick={onDislike} className={cn(button, disliked && 'text-ink')}>
        <ThumbsDown size={14} fill={disliked ? 'currentColor' : 'none'} />
      </button>
      {onReply ? (
        <button type="button" onClick={onReply} className={cn(button, 'font-medium')}>
          Responder
        </button>
      ) : null}
      {mine && onDelete ? (
        <button type="button" onClick={onDelete} className={button} aria-label="Excluir comentário">
          <Trash2 size={13} />
        </button>
      ) : null}
    </div>
  )
}

export function LessonComments({
  posts,
  onChange,
  readOnly = false,
}: {
  posts: DiscussionPost[]
  onChange: (posts: DiscussionPost[]) => void
  readOnly?: boolean
}) {
  const user = useSessionUser()
  const [replyingTo, setReplyingTo] = useState<{ parentId: string; author: string } | null>(null)
  const [openThreads, setOpenThreads] = useState<Record<string, boolean>>({})

  const mine = (author: string) => author === user.name
  const ordered = [...posts].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))

  const identity = () => ({
    author: user.name,
    initials: user.initials,
    role: user.jobTitle,
    createdAt: Date.now(),
    likes: 0,
    liked: false,
    disliked: false,
  })

  const addComment = (text: string) => {
    onChange([
      {
        id: `post-${Date.now()}`,
        text,
        when: 'agora',
        replies: [],
        ...identity(),
      },
      ...posts,
    ])
  }

  const addReply = (parentId: string, text: string) => {
    onChange(
      posts.map((post) =>
        post.id === parentId
          ? {
              ...post,
              replies: [...(post.replies ?? []), { id: `reply-${Date.now()}`, text, ...identity() }],
            }
          : post,
      ),
    )
    setOpenThreads((current) => ({ ...current, [parentId]: true }))
    setReplyingTo(null)
  }

  const react = (id: string, reaction: Reaction) => {
    onChange(
      posts.map((post) => {
        if (post.id === id) return applyReaction(post, reaction)
        return {
          ...post,
          replies: (post.replies ?? []).map((reply) => (reply.id === id ? applyReaction(reply, reaction) : reply)),
        }
      }),
    )
  }

  const remove = (id: string) => {
    onChange(
      posts
        .filter((post) => post.id !== id)
        .map((post) => ({ ...post, replies: (post.replies ?? []).filter((reply) => reply.id !== id) })),
    )
  }

  const replyBlock = (reply: DiscussionReply, parentId: string) => (
    <div key={reply.id} className="flex gap-3 py-2">
      <Avatar name={reply.author} initials={reply.initials} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-xs">
          <span className="font-medium text-ink">{reply.author}</span>
          <span className="ml-2 text-muted">{relativeTime(reply.createdAt, 'agora')}</span>
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink">{reply.text}</p>
        {readOnly ? null : (
          <Actions
            likes={reply.likes}
            liked={reply.liked}
            disliked={reply.disliked}
            mine={mine(reply.author)}
            onLike={() => react(reply.id, 'like')}
            onDislike={() => react(reply.id, 'dislike')}
            onReply={() => setReplyingTo({ parentId, author: reply.author })}
            onDelete={() => remove(reply.id)}
          />
        )}
      </div>
    </div>
  )

  return (
    <div className="flex flex-col gap-5">
      <h3 className="text-sm text-ink">
        {posts.length} {posts.length === 1 ? 'comentário' : 'comentários'}
      </h3>

      {readOnly ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted">
          Na simulação da visão do aluno, os comentários ficam só para consulta.
        </p>
      ) : (
        <div className="flex gap-3">
          <Avatar name={user.name} initials={user.initials} size="sm" />
          <div className="min-w-0 flex-1">
            <Composer placeholder="Adicione um comentário..." submitLabel="Comentar" onSubmit={addComment} />
          </div>
        </div>
      )}

      {ordered.length === 0 ? (
        <p className="text-sm text-muted">{readOnly ? 'Nenhum comentário ainda.' : 'Seja o primeiro a comentar.'}</p>
      ) : null}

      <div className="flex flex-col">
        {ordered.map((post, index) => {
          const replies = post.replies ?? []
          const open = openThreads[post.id] ?? (replies.length > 0 && replies.length <= 2)
          return (
            <article key={post.id} className={cn('flex gap-3 py-5', index > 0 && 'border-t border-line')}>
              <Avatar name={post.author} initials={post.initials} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-xs">
                  <span className="font-medium text-ink">{post.author}</span>
                  <span className="ml-2 text-muted">{relativeTime(post.createdAt, post.when)}</span>
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink">{post.text}</p>
                {readOnly ? null : (
                  <Actions
                    likes={post.likes ?? 0}
                    liked={Boolean(post.liked)}
                    disliked={Boolean(post.disliked)}
                    mine={mine(post.author)}
                    onLike={() => react(post.id, 'like')}
                    onDislike={() => react(post.id, 'dislike')}
                    onReply={() => setReplyingTo({ parentId: post.id, author: post.author })}
                    onDelete={() => remove(post.id)}
                  />
                )}

                {replies.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setOpenThreads((current) => ({ ...current, [post.id]: !open }))}
                    className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-accent hover:bg-fill"
                  >
                    <ChevronDown size={14} className={cn('transition-transform', open && 'rotate-180')} />
                    {replies.length} {replies.length === 1 ? 'resposta' : 'respostas'}
                  </button>
                ) : null}

                {open ? (
                  <div className="mt-2 border-l border-line pl-3 max-sm:-ml-6 sm:pl-4">{replies.map((reply) => replyBlock(reply, post.id))}</div>
                ) : null}

                {!readOnly && replyingTo?.parentId === post.id ? (
                  <div className="mt-3 flex gap-3">
                    <Avatar name={user.name} initials={user.initials} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Composer
                        autoFocus
                        placeholder={`Responder a ${replyingTo.author}...`}
                        submitLabel="Responder"
                        onSubmit={(text) => addReply(post.id, text)}
                        onCancel={() => setReplyingTo(null)}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
