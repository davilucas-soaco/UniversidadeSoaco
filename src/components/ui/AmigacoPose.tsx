import { cn } from '@/lib/cn'

const poses = {
  'boas-vindas': [687, 792],
  estudo: [607, 790],
  celebracao: [692, 801],
  certificado: [666, 803],
  busca: [623, 798],
} as const

export function AmigacoPose({
  pose,
  className,
}: {
  pose: keyof typeof poses
  className?: string
}) {
  const [width, height] = poses[pose]

  return (
    <img
      src={`/mascot/poses/amigaco-${pose}.png?v=4`}
      alt=""
      width={width}
      height={height}
      decoding="async"
      draggable={false}
      className={cn('pointer-events-none block w-auto object-contain select-none', className)}
    />
  )
}
