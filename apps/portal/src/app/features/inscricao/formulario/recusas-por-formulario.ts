import { computed, linkedSignal, type Signal } from '@angular/core';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  type DocumentosAvaliados,
  type ErroDoServidor,
  type SimulacaoDoFormulario,
  type DocumentoAvaliado,
  apontaODocumento,
  campoDaExigencia,
  compararPosicoes,
  ehCampoDeDocumento,
  localizarCampo,
  localizarRecusaDaOcorrencia,
  posicaoNaTela,
  classificarRecusaDoGrupo,
  titulosNaOrdemDaLista,
} from '@uniplus/shared-inscricao/formulario';

type RecusaRecebida = Pick<ErroDoServidor, 'campo' | 'mensagem'>;

/** Uma recusa do servidor ligada ao formulário que a mostra e ao nome com que a tela chama o campo. */
export interface RecusaNoFormulario extends ErroDoServidor {
  readonly formularioCodigo: string;
  /** O nome do campo, grupo, termo ou documento recusado; nulo quando a tela não o conhece. */
  readonly rotulo: string | null;
}

/** As recusas de cada formulário e o formulário da primeira, que a tela abre. */
export interface RecusasPorFormulario {
  /** Todas as recusas, cada uma com o formulário dela: as de pergunta e de grupo na ordem da tela, as de documento na das listas. */
  readonly itens: readonly RecusaNoFormulario[];
  readonly gerais: readonly ErroDoServidor[];
  readonly porFormulario: ReadonlyMap<string, readonly ErroDoServidor[]>;
  /** O formulário da primeira recusa da API (ADR-0125); nulo sem recusa. */
  readonly primeiro: string | null;
}

/** O que a tela sabe para ligar uma recusa ao formulário dela. */
export interface ReferenciasDasRecusas {
  readonly formularios: readonly FormularioApresentadoDoProcessoDto[];
  readonly documentos: readonly DocumentoAvaliado[];
  readonly simulacao?: SimulacaoDoFormulario;
  readonly simulacaoAtual?: SimulacaoDoFormulario;
}

/** Os documentos que a lista trouxe desde que a entrega das recusas chegou. */
function documentosDesdeAChegada(
  entrega: Signal<unknown>,
  atuais: Signal<readonly DocumentoAvaliado[]>,
): Signal<readonly DocumentoAvaliado[]> {
  return linkedSignal<
    { entrega: unknown; atuais: readonly DocumentoAvaliado[] },
    readonly DocumentoAvaliado[]
  >({
    source: () => ({ entrega: entrega(), atuais: atuais() }),
    computation: ({ entrega: nova, atuais: lista }, anterior) => {
      const vistos = anterior?.source.entrega === nova ? anterior?.value : undefined;
      return somarDocumentos(vistos ?? [], lista);
    },
  });
}

/** Junta as listas sem repetir a exigência da mesma pessoa. */
function somarDocumentos(
  vistos: readonly DocumentoAvaliado[],
  lista: readonly DocumentoAvaliado[],
): readonly DocumentoAvaliado[] {
  const porChave = new Map(
    [...vistos, ...lista].map((d) => [`${d.exigenciaId}:${d.ocorrenciaId ?? ''}`, d]),
  );
  return [...porChave.values()];
}

/**
 * Os documentos a que as recusas de uma entrega se ligam: os da lista de agora e, para o que saiu dela
 * depois, os que já estiveram nela desde a chegada.
 */
export function documentosDasRecusas(
  entrega: Signal<unknown>,
  avaliados: () => DocumentosAvaliados | null | undefined,
): Signal<readonly DocumentoAvaliado[]> {
  const atuais = computed<readonly DocumentoAvaliado[]>(() =>
    (avaliados()?.fases ?? []).flatMap((fase) => fase.documentos),
  );
  const vistos = documentosDesdeAChegada(entrega, atuais);
  // Sem repetir a exigência, e com as da lista de agora na ordem dela.
  return computed(() => somarDocumentos(atuais(), vistos()));
}

type Localizacao = Pick<RecusaNoFormulario, 'formularioCodigo' | 'rotulo'>;

/** Os documentos das recusas na ordem das listas dos formulários, cada um com o título que ela usa. */
function titulosDasListas({
  formularios,
  documentos,
  simulacao,
  simulacaoAtual,
}: ReferenciasDasRecusas): ReadonlyMap<DocumentoAvaliado, string> {
  const ocorrencias = (simulacaoAtual ?? simulacao)?.grupos ?? {};
  return new Map(
    formularios.flatMap(({ codigo, formulario }) => {
      const daLista = documentos.filter((d) => d.formularioCodigo === codigo);
      return [...titulosNaOrdemDaLista(daLista, formulario.coleta.grupos, ocorrencias)];
    }),
  );
}

/** A recusa sem pessoa alcança os documentos de todas: não leva o nome de uma delas. */
function localizarDocumento(
  campo: string,
  documentos: readonly DocumentoAvaliado[],
  titulos: ReadonlyMap<DocumentoAvaliado, string>,
): Localizacao | null {
  const documento = documentos.find((d) => apontaODocumento(campo, d));
  if (!documento?.formularioCodigo) return null;
  const daPessoa = campo === campoDaExigencia(documento.exigenciaId, documento.ocorrenciaId);
  const rotulo = (daPessoa ? titulos.get(documento) : undefined) ?? documento.nome;
  return { formularioCodigo: documento.formularioCodigo, rotulo };
}

function localizar(
  erro: RecusaRecebida,
  { formularios, documentos }: ReferenciasDasRecusas,
  titulos: ReadonlyMap<DocumentoAvaliado, string>,
): Localizacao | null {
  if (ehCampoDeDocumento(erro.campo)) return localizarDocumento(erro.campo, documentos, titulos);
  for (const { codigo, formulario } of formularios) {
    const rotulo = localizarCampo(formulario, erro.campo);
    if (rotulo !== null) return { formularioCodigo: codigo, rotulo };
  }
  return null;
}

function ligarOcorrencia(
  erro: RecusaRecebida,
  referencias: ReferenciasDasRecusas,
): RecusaNoFormulario | undefined {
  const ocorrencia = localizarRecusaDaOcorrencia(erro.campo, referencias.formularios, referencias);
  if (ocorrencia === undefined) return undefined;
  return ocorrencia ? { ...erro, ...ocorrencia } : semLocalizacao(erro, referencias);
}

/** O documento que a lista já não mostra, como o de pessoa retirada, fica por último. */
function posicaoNaLista(campo: string, lista: readonly DocumentoAvaliado[]): number {
  const indice = lista.findIndex((d) => apontaODocumento(campo, d));
  return indice < 0 ? lista.length : indice;
}

/** As recusas com posição trocam de lugar só entre si; as demais ficam onde estão. */
function reordenar(
  recusas: readonly RecusaNoFormulario[],
  posicao: (recusa: RecusaNoFormulario) => readonly number[] | null,
): RecusaNoFormulario[] {
  const ordenadas = recusas
    .flatMap((recusa) => {
      const onde = posicao(recusa);
      return onde ? [{ recusa, onde }] : [];
    })
    .sort((a, b) => compararPosicoes(a.onde, b.onde));
  return recusas.map((recusa) =>
    posicao(recusa) ? (ordenadas.shift()?.recusa ?? recusa) : recusa,
  );
}

function naOrdemDasListas(
  recusas: readonly RecusaNoFormulario[],
  titulos: ReadonlyMap<DocumentoAvaliado, string>,
): RecusaNoFormulario[] {
  const lista = [...titulos.keys()];
  return reordenar(recusas, ({ campo }) =>
    ehCampoDeDocumento(campo) ? [posicaoNaLista(campo, lista)] : null,
  );
}

/** As recusas de pergunta e de grupo de cada formulário seguem a tela; no empate, a ordem da API. */
function naOrdemDaTela(
  recusas: readonly RecusaNoFormulario[],
  { formularios, simulacao, simulacaoAtual }: ReferenciasDasRecusas,
): readonly RecusaNoFormulario[] {
  const ocorrencias = (simulacaoAtual ?? simulacao)?.grupos ?? {};
  return formularios.reduce(
    (ordenadas, { codigo, formulario }) =>
      reordenar(ordenadas, (recusa) =>
        recusa.formularioCodigo === codigo ? posicaoNaTela(formulario, recusa, ocorrencias) : null,
      ),
    recusas,
  );
}

function semLocalizacao(
  erro: RecusaRecebida,
  referencias: ReferenciasDasRecusas,
): RecusaNoFormulario {
  return {
    ...erro,
    campo: '',
    destino: { tipo: 'sem-localizacao' },
    formularioCodigo: referencias.formularios[0]?.codigo ?? '',
    rotulo: null,
  };
}

function ligar(
  erro: RecusaRecebida,
  referencias: ReferenciasDasRecusas,
  titulos: ReadonlyMap<DocumentoAvaliado, string>,
): RecusaNoFormulario {
  const ocorrencia = ligarOcorrencia(erro, referencias);
  if (ocorrencia) return ocorrencia;
  const achada = localizar(erro, referencias, titulos);
  if (!achada) return semLocalizacao(erro, referencias);
  const formularioCodigo = achada.formularioCodigo;
  const destino = classificarRecusaDoGrupo(erro.campo, referencias.formularios) ?? {
    tipo: 'campo' as const,
  };
  return { ...erro, destino, formularioCodigo, rotulo: achada.rotulo };
}

/**
 * Distribui as recusas pelos formulários em que a tela as mostra. O dado e o grupo são achados pela
 * apresentação do formulário, o termo pelo código dele nas regras, o documento pela exigência da avaliação.
 */
export function recusasPorFormulario(
  erros: readonly RecusaRecebida[],
  referencias: ReferenciasDasRecusas,
): RecusasPorFormulario {
  const titulos = titulosDasListas(referencias);
  const ligados = erros.map((erro) => ligar(erro, referencias, titulos));
  const naTela = naOrdemDaTela(ligados, referencias);
  const [gerais, localizados] = separarRecusas(naTela);
  return {
    itens: naOrdemDasListas(naTela, titulos),
    gerais,
    porFormulario: agruparPorFormulario(localizados),
    primeiro: ligados.find((erro) => erro.campo !== '')?.formularioCodigo ?? null,
  };
}

function agruparPorFormulario(itens: readonly RecusaNoFormulario[]): Map<string, ErroDoServidor[]> {
  const porFormulario = new Map<string, ErroDoServidor[]>();
  for (const { formularioCodigo, campo, mensagem, destino } of itens) {
    porFormulario.set(formularioCodigo, [
      ...(porFormulario.get(formularioCodigo) ?? []),
      { campo, mensagem, destino },
    ]);
  }
  return porFormulario;
}

function separarRecusas(
  itens: readonly RecusaNoFormulario[],
): [RecusaNoFormulario[], RecusaNoFormulario[]] {
  const gerais: RecusaNoFormulario[] = [];
  const localizados: RecusaNoFormulario[] = [];
  for (const erro of itens) (erro.campo === '' ? gerais : localizados).push(erro);
  return [gerais, localizados];
}
