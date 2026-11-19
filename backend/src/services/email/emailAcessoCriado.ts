import { primeiroNome } from './emailCursoAtribuido.js'
import { botaoEmail, CORES, escapar, layoutEmailUniversidade } from './layoutEmail.js'

export type DadosEmailAcessoCriado = {
  nome: string
  email: string
  senha: string
  papel: 'administrador' | 'colaborador'
  link: string
}

function passo(numero: number, titulo: string, texto: string) {
  return `
    <td valign="top" width="33%" style="padding:0 6px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CORES.painel};border:1px solid ${CORES.borda};border-radius:12px;">
        <tr>
          <td style="padding:14px 14px 16px;">
            <span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:999px;background:${CORES.marinho};color:#ffffff;font-size:13px;font-weight:700;text-align:center;">${numero}</span>
            <p style="margin:10px 0 4px;font-size:13px;font-weight:700;color:${CORES.texto};">${escapar(titulo)}</p>
            <p style="margin:0;font-size:12px;line-height:1.5;color:${CORES.suave};">${escapar(texto)}</p>
          </td>
        </tr>
      </table>
    </td>`
}

/** E-mail de boas-vindas com o login e a senha inicial, no layout da Universidade. */
export function emailAcessoCriado({ nome, email, senha, papel, link }: DadosEmailAcessoCriado) {
  const administrador = papel === 'administrador'
  const perfil = administrador ? 'administrador' : 'aluno'
  const assunto = administrador
    ? 'Seu acesso de administrador na Universidade Só Aço'
    : 'Seu acesso à Universidade Só Aço'

  const oQueFaz = administrador
    ? 'Como administrador, você destina cursos, cadastra usuários e gerencia conteúdos, indicadores e configurações.'
    : 'Como aluno, você acompanha o Dashboard e Meus cursos. Os treinamentos aparecem quando um administrador os destina a você.'

  const corpo = `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CORES.painel};border-left:4px solid ${CORES.laranja};border-radius:0 12px 12px 0;">
      <tr>
        <td style="padding:16px 18px;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${CORES.laranjaEscuro};">Recado do Amigaço</p>
          <p style="margin:0;font-size:15px;line-height:1.6;color:${CORES.texto};">
            Oi, <strong>${escapar(primeiroNome(nome))}</strong>! Seu acesso de ${perfil} na Universidade Corporativa Só Aço já está pronto.
            Guarde os dados abaixo e entre quando quiser.
          </p>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:24px 0 0;border:1px solid ${CORES.borda};border-radius:14px;border-collapse:separate;">
      <tr>
        <td style="padding:18px 20px 6px;">
          <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${CORES.marinho};">Seus dados de acesso</p>
        </td>
      </tr>
      <tr>
        <td style="padding:8px 20px 18px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CORES.painel};border-radius:12px;">
            <tr>
              <td style="padding:14px 16px;border-bottom:1px solid ${CORES.borda};">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${CORES.suave};">E-mail de login</p>
                <p style="margin:4px 0 0;font-size:15px;line-height:1.4;font-weight:700;color:${CORES.marinho};">${escapar(email)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 16px;">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${CORES.suave};">Senha inicial</p>
                <p style="margin:4px 0 0;font-family:Consolas, 'Courier New', monospace;font-size:18px;line-height:1.4;font-weight:800;color:${CORES.marinho};">${escapar(senha)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:20px 0 0;background:${CORES.laranjaSuave};border:1px solid rgba(243,156,18,0.45);border-radius:12px;">
      <tr>
        <td style="padding:14px 16px;font-size:14px;line-height:1.55;color:${CORES.texto};">
          <strong style="color:${CORES.laranjaEscuro};">Troque a senha no primeiro acesso.</strong>
          O sistema pede uma senha pessoal antes de liberar a plataforma. Depois disso, use só a nova senha.
        </td>
      </tr>
    </table>

    <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:${CORES.texto};">${oQueFaz}</p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:30px 0 0;">
      <tr><td align="center">${botaoEmail('Entrar na Universidade', link)}</td></tr>
      <tr>
        <td align="center" style="padding:14px 0 0;font-size:12px;line-height:1.5;color:${CORES.suave};">
          Se o botão não abrir, copie e cole no navegador:<br />
          <a href="${escapar(link)}" style="color:${CORES.marinhoClaro};word-break:break-all;">${escapar(link)}</a>
        </td>
      </tr>
    </table>

    <p style="margin:32px 0 12px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${CORES.marinho};">Como entrar</p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
      <tr>
        ${passo(1, 'Abra o link', 'Use o botão acima no computador ou no celular.')}
        ${passo(2, 'Entre', 'Informe o e-mail de login e a senha inicial deste aviso.')}
        ${passo(3, 'Crie a sua senha', 'Escolha uma senha pessoal para os próximos acessos.')}
      </tr>
    </table>`

  const html = layoutEmailUniversidade({
    preheader: `Login ${email} · senha inicial neste e-mail · troque no primeiro acesso`,
    selo: administrador ? 'Acesso de administrador' : 'Acesso de aluno',
    titulo: `${primeiroNome(nome)}, seu acesso está pronto`,
    subtitulo: administrador
      ? 'Você já pode administrar a Universidade Corporativa.'
      : 'Você já pode começar os seus treinamentos.',
    corpo,
    rodape: 'Você recebeu este e-mail porque um acesso foi criado para você. Esta é uma mensagem automática, por favor não responda.',
  })

  return { assunto, html }
}
