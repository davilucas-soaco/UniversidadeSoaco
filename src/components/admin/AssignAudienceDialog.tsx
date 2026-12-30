import { useEffect, useState } from 'react'
import { AudiencePicker } from '@/components/admin/AudiencePicker'
import { BusinessDaysField } from '@/components/admin/BusinessDaysField'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { courseAdminApi } from '@/lib/adminApi'
import { audienceReach, type AudienceSelection } from '@/lib/audience'
import type { CourseAudienceOptions } from '@/types'

export type AudienceTarget = {
  kind: 'course' | 'trail'
  id: string
  title: string
  audience: AudienceSelection
  mandatory: boolean
  dueBusinessDays: number | null
}

/** Destina o curso ou a trilha sem abrir o cadastro. */
export function AssignAudienceDialog({
  target,
  onClose,
  onSave,
}: {
  target: AudienceTarget | null
  onClose: () => void
  onSave: (target: AudienceTarget, value: { audience: AudienceSelection; mandatory: boolean; dueBusinessDays: number | null }) => Promise<void>
}) {
  const [options, setOptions] = useState<CourseAudienceOptions | null>(null)
  const [optionsError, setOptionsError] = useState<string | null>(null)
  const [audience, setAudience] = useState<AudienceSelection>({ userIds: [], classIds: [] })
  const [mandatory, setMandatory] = useState(false)
  const [dueBusinessDays, setDueBusinessDays] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!target) return
    setAudience(target.audience)
    setMandatory(target.mandatory)
    setDueBusinessDays(target.dueBusinessDays ? String(target.dueBusinessDays) : '')
    setError(null)
  }, [target?.id, target?.kind])

  useEffect(() => {
    if (!target || options || optionsError) return
    let active = true
    courseAdminApi
      .options()
      .then((data) => {
        if (active) setOptions(data)
      })
      .catch((caught: unknown) => {
        if (active) setOptionsError(caught instanceof Error ? caught.message : 'Não foi possível carregar os destinatários.')
      })
    return () => {
      active = false
    }
  }, [options, optionsError, target])

  const reach = options ? audienceReach(options, audience) : 0
  const noun = target?.kind === 'trail' ? 'a trilha' : 'o curso'

  const save = async () => {
    if (!target) return
    const days = Number(dueBusinessDays)
    if (mandatory && (!Number.isInteger(days) || days < 1)) {
      setError(target.kind === 'trail' ? 'Defina o prazo da trilha obrigatória em dias úteis.' : 'Defina o prazo do curso obrigatório em dias úteis.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSave(target, { audience, mandatory, dueBusinessDays: mandatory ? days : null })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível destinar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={Boolean(target)} title={target ? `Destinar ${target.title}` : 'Destinar'} onClose={saving ? () => undefined : onClose} width="max-w-3xl">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-muted">
          Escolha quem recebe {noun}. O cadastro do conteúdo continua como está.
        </p>
        {options ? (
          <span className="shrink-0 text-xs text-muted" aria-live="polite">
            {reach === 0
              ? 'Ninguém selecionado'
              : `${reach} colaborador${reach > 1 ? 'es recebem' : ' recebe'} ${noun}`}
          </span>
        ) : null}
      </div>
      {optionsError ? <p className="mt-4 text-sm text-danger">{optionsError}</p> : null}
      {!options && !optionsError ? (
        <div className="flex justify-center py-10">
          <Spinner className="h-6 w-6" />
        </div>
      ) : null}
      {options ? (
        <div className="mt-4 flex flex-col gap-5">
          <AudiencePicker options={options} value={audience} onChange={setAudience} />
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Switch
                checked={mandatory}
                onChange={setMandatory}
                label={target?.kind === 'trail' ? 'Trilha obrigatória' : 'Curso obrigatório'}
              />
              <div>
                <p className="text-sm font-medium text-ink">{target?.kind === 'trail' ? 'Trilha obrigatória' : 'Curso obrigatório'}</p>
                <p className="text-xs text-muted">
                  Dias úteis para concluir. Fins de semana não contam. Depois do prazo, o acesso é bloqueado.
                </p>
              </div>
            </div>
            {mandatory ? <BusinessDaysField value={dueBusinessDays} onChange={setDueBusinessDays} /> : null}
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <div className="soaco-actions mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button onClick={() => void save()} disabled={saving || !options} icon={saving ? <Spinner className="h-4 w-4" /> : undefined}>
          Salvar destinação
        </Button>
      </div>
    </Modal>
  )
}
