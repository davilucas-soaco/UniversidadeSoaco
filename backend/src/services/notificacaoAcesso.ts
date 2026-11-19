import { appPublicUrl } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { emailAcessoCriado } from './email/emailAcessoCriado.js'
import { enviarEmailSistema } from './email/systemEmail.js'

const CATEGORIA = 'acesso-criado'

/** Envia o e-mail de acesso. Retorna false quando a trava de envio suprime o disparo. */
export async function enviarAvisoAcesso(input: {
  usuarioId: string
  nome: string
  email: string
  senha: string
  papel: 'administrador' | 'colaborador'
}) {
  const { assunto, html } = emailAcessoCriado({
    nome: input.nome,
    email: input.email,
    senha: input.senha,
    papel: input.papel,
    link: `${appPublicUrl}/login`,
  })
  const enviado = await enviarEmailSistema({ to: input.email, subject: assunto, html })
  if (enviado) {
    await prisma.emailDisparoLog
      .create({
        data: {
          categoria: CATEGORIA,
          chave: `${CATEGORIA}:${input.usuarioId}`,
          destinatarios: input.email,
          assunto,
        },
      })
      .catch((error) => {
        console.error('[email] Acesso enviado, mas o registro do disparo falhou:', error instanceof Error ? error.message : error)
      })
  }
  return enviado
}
