export const TERMOS_ATUALIZADOS_EM = '28 de dezembro de 2026'

export type TermosSecao = {
  titulo: string
  paragrafos: string[]
}

/** Texto vigente dos termos de uso e da política de privacidade da Universidade Só Aço. */
export const TERMOS_SECOES: TermosSecao[] = [
  {
    titulo: '1. Sobre este documento',
    paragrafos: [
      'Estes Termos de Uso e esta Política de Privacidade regulam o acesso e o uso da plataforma Universidade Só Aço, ambiente interno de capacitação da empresa. Ao entrar na plataforma, o colaborador declara que leu, compreendeu e concorda com as regras abaixo.',
      'O aceite é obrigatório no primeiro acesso. Sem esse aceite, o uso da plataforma permanece bloqueado.',
    ],
  },
  {
    titulo: '2. Uso fora do horário de expediente',
    paragrafos: [
      'O consumo da plataforma Universidade Só Aço fora do horário de expediente não gera hora extra, banco de horas, adicional, compensação ou qualquer outra contraprestação.',
      'O acesso em horário diverso do expediente é facultativo e não caracteriza convocação, sobreaviso, plantão nem tempo à disposição do empregador. Estudar, assistir aulas, realizar provas ou consultar conteúdos fora da jornada não altera o controle de ponto e não cria direito a pagamento adicional.',
      'A empresa recomenda que a capacitação ocorra, sempre que possível, dentro do horário de trabalho definido pela gestão. O uso voluntário fora desse horário não transforma o estudo em jornada extraordinária.',
    ],
  },
  {
    titulo: '3. Conta e responsabilidade de acesso',
    paragrafos: [
      'O acesso é pessoal e intransferível. O colaborador deve manter a senha em sigilo, não compartilhar o login e encerrar a sessão ao usar computador compartilhado.',
      'Atividades realizadas com a conta do colaborador são de sua responsabilidade, salvo comprovação de uso indevido por terceiro após comunicação imediata à administração da plataforma.',
    ],
  },
  {
    titulo: '4. Finalidade da plataforma',
    paragrafos: [
      'A Universidade Só Aço destina-se à capacitação, à integração, ao acompanhamento de trilhas, provas, avaliações e certificados internos. Os conteúdos não substituem procedimentos oficiais de segurança, qualidade ou operação quando estes forem exigidos pela empresa.',
      'É vedado usar a plataforma para fins particulares, comerciais, ilícitos ou alheios à atividade profissional.',
    ],
  },
  {
    titulo: '5. Conduta do usuário',
    paragrafos: [
      'O colaborador deve utilizar a plataforma com respeito, sem ofensas, discriminação, assédio ou publicação de conteúdo inadequado em comentários e demais espaços de interação.',
      'É proibido tentar burlar provas, compartilhar gabaritos, copiar materiais protegidos, interferir no funcionamento do sistema ou acessar áreas sem autorização.',
    ],
  },
  {
    titulo: '6. Dados pessoais tratados',
    paragrafos: [
      'Para operar a plataforma, a empresa trata dados como nome, e-mail ou usuário de acesso, cargo, setor, classe, foto de perfil, registros de login, progresso nos cursos, notas, tentativas de prova, avaliações, certificados e interações necessárias ao acompanhamento da capacitação.',
      'O tratamento ocorre para execução do contrato de trabalho e das políticas internas de treinamento, cumprimento de obrigações legais e legítimo interesse na gestão da capacitação, sempre nos limites da Lei Geral de Proteção de Dados (Lei nº 13.709/2018).',
    ],
  },
  {
    titulo: '7. Uso dos dados e compartilhamento',
    paragrafos: [
      'Os dados de progresso, desempenho e certificados podem ser consultados por administradores e gestores autorizados, exclusivamente para gestão da capacitação, indicadores internos e cumprimento de requisitos da função.',
      'A empresa não vende dados pessoais. O compartilhamento ocorre apenas quando necessário à operação da plataforma, ao cumprimento de obrigação legal ou a prestadores que atuem sob instrução e confidencialidade.',
    ],
  },
  {
    titulo: '8. Armazenamento, segurança e retenção',
    paragrafos: [
      'A plataforma adota medidas técnicas e administrativas razoáveis para proteger os dados contra acesso não autorizado, perda ou alteração indevida. Nenhum sistema é isento de risco, e o colaborador também deve zelar pela segurança da própria conta.',
      'Os registros de capacitação são mantidos pelo tempo necessário às finalidades descritas, às obrigações trabalhistas e regulatórias e à defesa de direitos. Depois disso, os dados são eliminados ou anonimizados, quando cabível.',
    ],
  },
  {
    titulo: '9. Direitos do titular',
    paragrafos: [
      'O colaborador pode solicitar confirmação de tratamento, acesso, correção de dados incompletos ou desatualizados e informações sobre o uso dos seus dados, pelos canais internos da empresa.',
      'Alguns registros de treinamento, prova e certificado podem ser conservados mesmo após pedido de exclusão, quando houver obrigação legal ou necessidade de comprovação da capacitação.',
    ],
  },
  {
    titulo: '10. Propriedade dos conteúdos',
    paragrafos: [
      'Textos, vídeos, documentos, marcas, layout e demais materiais da Universidade Só Aço pertencem à empresa ou a seus licenciadores. O acesso autoriza apenas o uso interno para capacitação, sem cópia, distribuição ou exploração fora desse fim.',
    ],
  },
  {
    titulo: '11. Disponibilidade e alterações',
    paragrafos: [
      'A empresa pode atualizar conteúdos, regras, funcionalidades e este documento. Quando a versão dos termos mudar, um novo aceite poderá ser exigido no próximo acesso.',
      'A plataforma pode ficar temporariamente indisponível por manutenção, atualização ou falha técnica, sem que isso gere direito a hora extra ou a qualquer compensação pelo tempo sem acesso.',
    ],
  },
  {
    titulo: '12. Aceite',
    paragrafos: [
      'Ao marcar a confirmação de leitura e aceitar, o colaborador declara que leu este documento até o final, compreendeu as regras de uso e de privacidade e está ciente de que o consumo da plataforma fora do horário de expediente não gera hora extra.',
      'Em caso de dúvida sobre estes termos ou sobre o tratamento de dados, o colaborador deve procurar a administração da Universidade Só Aço ou o setor responsável na empresa.',
    ],
  },
]
