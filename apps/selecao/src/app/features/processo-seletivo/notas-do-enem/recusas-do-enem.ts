import {
  ProblemI18nService,
  paginaDoProblema,
  referenciaDaRecusa,
  type ProblemDetails,
  type ReferenciaAoSuporte,
  ehFalhaDoCliente,
  ehPedidoNaoEnviado,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_PROBLEM_CODES } from '@uniplus/shared-core/idempotency';

/**
 * De onde a recusa veio: a geração do envio, o download de uma parte dele, a importação do retorno
 * ou a abertura de um lote.
 */
export type ContextoDaRecusa = 'envio' | 'parte' | 'importacao' | 'lote' | 'decisao';

/** O que a tela mostra de uma recusa: o que houve, o que fazer e quanto dela se sabe. */
export interface RecusaExplicada {
  readonly titulo: string;
  readonly explicacao: string;
  readonly causa: string | null;
  readonly orientacao: string;
  /** `warning` quando a recusa pede só que se espere algo acontecer, e não que se corrija algo. */
  readonly nivel: 'danger' | 'warning';
  /** Posição da recusa no arquivo, quando informada pela API. */
  readonly detalhe: string | null;
  /** O catálogo de leiautes mudou: a tela precisa relê-lo e limpar a escolha. */
  readonly recarregarCatalogo: boolean;
  readonly relerConflitos: boolean;
  /** O código do erro e o identificador do pedido que a resposta traz; nulo sem resposta ou fora do formato da API. */
  readonly referencia: ReferenciaAoSuporte | null;
  readonly pagina: ReturnType<typeof paginaDoProblema>;
}

const PREFIXO = 'uniplus.selecao.notas_do_enem.';
const PROCESSO_NAO_ENCONTRADO = 'uniplus.selecao.processo_seletivo.nao_encontrado';

const TITULO_DA_IMPORTACAO = 'Arquivo recusado: nenhuma nota foi gravada.';
const TITULOS: Readonly<Record<ContextoDaRecusa, string>> = {
  envio: 'Não foi possível gerar o arquivo de envio.',
  parte: 'Não foi possível baixar a parte.',
  importacao: TITULO_DA_IMPORTACAO,
  lote: 'Não foi possível abrir o lote.',
  decisao: 'Não foi possível registrar a decisão.',
};

interface Texto {
  readonly orientacao: string;
  readonly nivel?: 'warning';
  readonly recarregarCatalogo?: true;
  readonly relerConflitos?: true;
}

/** O envio parou na renovação do acesso: a API não o recebeu, então nada foi gravado. */
const PEDIDO_NAO_ENVIADO: Texto = {
  orientacao: 'Nada foi gravado no servidor. Tente de novo.',
};

/** Com um só leiaute no catálogo não há o que conferir na escolha: o texto fala só do arquivo. */
const ARQUIVO_FORA_DO_LEIAUTE_COM_UM: Texto = {
  orientacao: 'Envie o arquivo exatamente como o INEP o devolveu. Não o edite para fazê-lo passar.',
};

export interface OpcoesDaRecusa {
  /** O catálogo oferece mais de um leiaute; sem isso, a recusa não manda conferir a escolha. */
  readonly variosLeiautes?: boolean;
}

const POR_CODIGO: Readonly<Record<string, Texto>> = {
  [`${PREFIXO}escolha_repetida`]: {
    orientacao: 'Para trocar a decisão, escolha outra linha ou escreva outra justificativa.',
    relerConflitos: true,
  },
  [`${PREFIXO}conflito_de_importacao_que_nao_vale`]: {
    orientacao:
      'Este conflito é de uma importação que já não vale para a inscrição. Abra a importação vigente.',
    relerConflitos: true,
  },
  [`${PREFIXO}linha_fora_do_conflito`]: {
    orientacao: 'Escolha uma das linhas mostradas para este curso.',
    relerConflitos: true,
  },
  [`${PREFIXO}linha_eliminada_no_curso`]: {
    orientacao: 'Escolha outra linha: esta não concorre neste curso.',
    relerConflitos: true,
  },
  [`${PREFIXO}conflito_nao_encontrado`]: {
    orientacao: 'Releia a lista de conflitos da importação.',
    relerConflitos: true,
  },
  [`${PREFIXO}justificativa_da_escolha_invalida`]: {
    orientacao: 'Escreva a justificativa, com até 500 caracteres.',
  },
  [`${PREFIXO}fora_do_periodo_da_fase`]: {
    orientacao: 'A decisão só pode ser trocada enquanto o período da fase estiver aberto.',
    relerConflitos: true,
  },
  [`${PREFIXO}arquivo_fora_do_leiaute`]: {
    orientacao:
      'Confira se o leiaute selecionado é o do arquivo e envie o arquivo exatamente como o INEP o devolveu. Não o edite para fazê-lo passar.',
  },
  [`${PREFIXO}codigo_de_situacao_desconhecido`]: {
    orientacao: 'Não altere o arquivo. Informe à equipe técnica a linha e a coluna indicadas.',
  },
  [`${PREFIXO}arquivo_vazio`]: {
    orientacao: 'Escolha o arquivo de retorno do INEP e tente de novo.',
  },
  [`${PREFIXO}arquivo_grande_demais`]: {
    orientacao: 'Confira se é o retorno do INEP deste processo. Se for, acione a equipe técnica.',
  },
  [`${PREFIXO}tipo_de_arquivo_nao_aceito`]: {
    orientacao:
      'Envie o arquivo de texto como o INEP o devolveu, sem abri-lo e salvá-lo de novo numa planilha.',
  },
  [`${PREFIXO}leiaute_indisponivel`]: {
    orientacao: 'A lista de leiautes foi atualizada. Escolha outro.',
    recarregarCatalogo: true,
  },
  [`${PREFIXO}edicao_nao_admitida`]: {
    orientacao:
      'O edital divulgado pode diferir da configuração em edição, se houver uma retificação em andamento. Escolha outra edição ou confira a divulgação.',
  },
  [`${PREFIXO}etapa_sem_nota_do_enem`]: {
    orientacao: 'Revise a configuração das etapas numa retificação.',
  },
  [`${PREFIXO}etapa_nao_encontrada`]: {
    orientacao:
      'Recarregue a página. Se persistir, o edital divulgado tem outra configuração de etapas.',
  },
  [`${PREFIXO}edicao_sem_inscritos`]: {
    orientacao: 'Gere o arquivo depois que os candidatos enviarem as inscrições.',
    nivel: 'warning',
  },
  [`${PREFIXO}oferta_de_inscricao_fora_do_edital`]: {
    orientacao:
      'Confira a retificação que retirou o curso, recoloque-o por nova retificação, divulgue-a e importe o arquivo de novo.',
  },
  [`${PREFIXO}lote_nao_encontrado`]: {
    orientacao: 'Recarregue o histórico.',
  },
  [`${PREFIXO}parte_do_envio_nao_informada`]: {
    orientacao: 'Escolha o envio e a parte.',
  },
  [`${PREFIXO}retorno_de_envio_superado`]: {
    orientacao: 'Há envio mais recente; confira as partes do envio atual.',
  },
  [`${PREFIXO}retorno_nao_corresponde_a_parte`]: {
    orientacao: 'Confira se o arquivo é o retorno da parte escolhida; não o edite.',
  },
  [`${PREFIXO}envio_ao_inep_nao_encontrado`]: {
    orientacao: 'Releia o histórico de envios.',
  },
  [`${PREFIXO}parte_do_envio_nao_encontrada`]: {
    orientacao: 'Releia o histórico de envios.',
  },
  [PROCESSO_NAO_ENCONTRADO]: {
    orientacao: 'O envio e a importação só existem depois da divulgação.',
  },
};

/** As recusas em que o envio ou a parte em tela já não valem: é preciso reler os envios da edição. */
const CODIGOS_QUE_PEDEM_RELER_OS_ENVIOS: ReadonlySet<string> = new Set([
  `${PREFIXO}retorno_de_envio_superado`,
  `${PREFIXO}retorno_nao_corresponde_a_parte`,
  `${PREFIXO}envio_ao_inep_nao_encontrado`,
  `${PREFIXO}parte_do_envio_nao_encontrada`,
]);

const FORMULARIO_ILEGIVEL: Texto = {
  orientacao: 'Escolha o arquivo de novo e tente outra vez.',
};
const SEM_PERMISSAO: Texto = {
  orientacao: 'Se precisa dela, peça o acesso à equipe responsável.',
};
const ARQUIVO_GRANDE: Texto = POR_CODIGO[`${PREFIXO}arquivo_grande_demais`];
const TIPO_NAO_ACEITO: Texto = POR_CODIGO[`${PREFIXO}tipo_de_arquivo_nao_aceito`];

/** Os contextos em que o pedido sem resposta é um envio; `parte` e `lote` são consultas. */
const CONTEXTOS_DE_ENVIO: ReadonlySet<ContextoDaRecusa> = new Set([
  'importacao',
  'envio',
  'decisao',
]);

const ORIENTACAO_DA_INCERTEZA: Readonly<Record<ContextoDaRecusa, string>> = {
  importacao:
    'Não é possível afirmar se o arquivo foi importado. Confira o histórico de lotes antes de enviar de novo; reenviar o mesmo arquivo não duplica nada.',
  envio:
    'Cada geração fica registrada no histórico de envios. Confira-o antes de gerar outro arquivo.',
  parte: 'Baixar não altera nada: tente de novo.',
  lote: '',
  decisao:
    'Não é possível afirmar se a decisão foi registrada. Releia a lista de conflitos antes de tentar novamente.',
};

/**
 * Sem resposta, com erro do servidor, com execução anterior ainda em curso ou com resposta de
 * sucesso fora do contrato, não se sabe se o pedido foi gravado (emenda da ADR-0014).
 */
export function falhaIncerta(problem: ProblemDetails): boolean {
  return (
    problem.status < 400 ||
    problem.status >= 500 ||
    problem.code === IDEMPOTENCY_PROBLEM_CODES.PROCESSING_CONFLICT
  );
}

/** O envio ou a parte escolhidos já não valem; a tela relê os envios e pede nova escolha. */
export function pedeRelerEnvios(problem: ProblemDetails): boolean {
  return CODIGOS_QUE_PEDEM_RELER_OS_ENVIOS.has(problem.code);
}

/** Explica a recusa e orienta os próximos passos. */
export function explicarRecusa(
  problem: ProblemDetails,
  contexto: ContextoDaRecusa,
  opcoes: OpcoesDaRecusa = {},
): RecusaExplicada {
  if (falhaIncerta(problem)) return recusaDeFalhaIncerta(problem, contexto);
  if (ehPedidoNaoEnviado(problem)) return montar(PEDIDO_NAO_ENVIADO, problem, contexto);
  return montarPeloMapa(problem, contexto, opcoes);
}

function montarPeloMapa(
  problem: ProblemDetails,
  contexto: ContextoDaRecusa,
  opcoes: OpcoesDaRecusa,
): RecusaExplicada {
  const causa = causaDaEstrutura(problem);
  const recusa = causa ? { ...problem, code: causa.code } : problem;
  const mapeado = textoDoCodigo(recusa, opcoes);
  if (mapeado !== undefined) return montar(mapeado, recusa, contexto);
  const porStatus = textoPorStatus(problem.status, contexto);
  if (porStatus !== null) return montar(porStatus, problem, contexto);

  return montar(textoDaRecusaSemMapa(contexto), problem, contexto);
}

function textoDoCodigo(problem: ProblemDetails, opcoes: OpcoesDaRecusa): Texto | undefined {
  return problem.code === `${PREFIXO}arquivo_fora_do_leiaute` && opcoes.variosLeiautes === false
    ? ARQUIVO_FORA_DO_LEIAUTE_COM_UM
    : POR_CODIGO[problem.code];
}

/** Sem resposta da API não há pedido registrado no servidor: nada a levar ao suporte. */
function referenciaDoPedido(problem: ProblemDetails): ReferenciaAoSuporte | null {
  return problem.status === 0 ? null : referenciaDaRecusa(problem);
}

function detalhesDaRecusa(problem: ProblemDetails) {
  return {
    relerConflitos: false,
    referencia: referenciaDoPedido(problem),
    pagina: problem.status === 0 ? null : paginaDoProblema(problem),
  };
}

function tituloDaIncerta(problem: ProblemDetails, contexto: ContextoDaRecusa): string {
  const semRespostaDoEnvio = CONTEXTOS_DE_ENVIO.has(contexto) && ehFalhaDoCliente(problem);
  return semRespostaDoEnvio ? TITULO_SEM_RESPOSTA : 'Não foi possível concluir a operação.';
}

function recusaDeFalhaIncerta(
  problem: ProblemDetails,
  contexto: ContextoDaRecusa,
): RecusaExplicada {
  return {
    titulo: tituloDaIncerta(problem, contexto),
    explicacao: new ProblemI18nService().resolve(problem).title,
    causa: null,
    orientacao: ORIENTACAO_DA_INCERTEZA[contexto],
    nivel: 'danger',
    detalhe: null,
    recarregarCatalogo: false,
    ...detalhesDaRecusa(problem),
  };
}

function textoDaRecusaSemMapa(contexto: ContextoDaRecusa): Texto {
  if (contexto === 'importacao') {
    return {
      orientacao: 'Confira o leiaute escolhido e o arquivo. Se persistir, acione a equipe técnica.',
    };
  }
  if (contexto === 'parte') {
    return {
      orientacao: 'Baixar não altera nada: tente de novo. Se persistir, acione a equipe técnica.',
    };
  }
  return { orientacao: 'Se persistir, acione a equipe técnica.' };
}

function textoPorStatus(status: number, contexto: ContextoDaRecusa): Texto | null {
  if (status === 403) return SEM_PERMISSAO;
  if (contexto !== 'importacao') return null;
  if (status === 413) return ARQUIVO_GRANDE;
  if (status === 415) return TIPO_NAO_ACEITO;
  if (status === 400) return FORMULARIO_ILEGIVEL;
  return null;
}

function montar(
  texto: Texto,
  problem: ProblemDetails,
  contexto: ContextoDaRecusa,
): RecusaExplicada {
  return {
    ...identificacaoDaRecusa(texto, problem, contexto),
    orientacao: texto.orientacao,
    nivel: texto.nivel ?? 'danger',
    detalhe: posicaoNoArquivo(problem),
    recarregarCatalogo: texto.recarregarCatalogo === true,
    ...detalhesDaRecusa(problem),
    relerConflitos: texto.relerConflitos === true,
  };
}

function identificacaoDaRecusa(texto: Texto, problem: ProblemDetails, contexto: ContextoDaRecusa) {
  return {
    titulo: tituloDe(texto, contexto),
    explicacao: new ProblemI18nService().resolve(problem).title,
    causa: causaDaEstrutura(problem)?.message ?? null,
  };
}

function tituloDe(texto: Texto, contexto: ContextoDaRecusa): string {
  if (texto.nivel === 'warning') return 'Não há o que enviar ao INEP.';
  return TITULOS[contexto];
}

function causaDaEstrutura(problem: ProblemDetails) {
  const causa = problem.errors?.[0];
  const codigos = [
    `${PREFIXO}arquivo_fora_do_leiaute`,
    `${PREFIXO}codigo_de_situacao_desconhecido`,
  ];
  return problem.status === 422 && causa?.field === 'arquivo' && codigos.includes(causa.code)
    ? causa
    : undefined;
}

function posicaoNoArquivo(problem: ProblemDetails): string | null {
  const posicao = causaDaEstrutura(problem)?.posicaoNoArquivo;
  if (!posicao) return null;
  return posicao.coluna === undefined
    ? `Linha ${posicao.linha}.`
    : `Linha ${posicao.linha}, coluna ${posicao.coluna}.`;
}
