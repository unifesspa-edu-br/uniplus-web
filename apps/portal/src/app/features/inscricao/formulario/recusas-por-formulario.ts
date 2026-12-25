import { computed, linkedSignal, type Signal } from '@angular/core';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import {
  type DocumentosAvaliados,
  type ErroDoServidor,
  type SimulacaoDoFormulario,
  apontaODocumento,
  ehCampoDeDocumento,
  localizarCampo,
  localizarRecusaDaOcorrencia,
  atualizarRecusaDaOcorrencia,
  classificarRecusaDoGrupo,
} from '@uniplus/shared-inscricao/formulario';

type RecusaRecebida = Pick<ErroDoServidor, 'campo' | 'mensagem'>;

type DocumentoAvaliado = DocumentosAvaliados['fases'][number]['documentos'][number];
export type DocumentoDaRecusa = Pick<
  DocumentoAvaliado,
  'exigenciaId' | 'ocorrenciaId' | 'nome' | 'formularioCodigo'
>;

/** Uma recusa do servidor ligada ao formulário que a mostra e ao nome com que a tela chama o campo. */
export interface RecusaNoFormulario extends ErroDoServidor {
  readonly formularioCodigo: string;
  /** O nome do campo, grupo, termo ou documento recusado; nulo quando a tela não o conhece. */
  readonly rotulo: string | null;
}

/** As recusas de cada formulário e o formulário da primeira, que a tela abre. */
export interface RecusasPorFormulario {
  /** Todas as recusas, na ordem da API, cada uma com o formulário dela. */
  readonly itens: readonly RecusaNoFormulario[];
  readonly gerais: readonly ErroDoServidor[];
  readonly porFormulario: ReadonlyMap<string, readonly ErroDoServidor[]>;
  /** O formulário da primeira recusa da API (ADR-0125); nulo sem recusa. */
  readonly primeiro: string | null;
}

/** O que a tela sabe para ligar uma recusa ao formulário dela. */
export interface ReferenciasDasRecusas {
  readonly formularios: readonly FormularioApresentadoDoProcessoDto[];
  readonly documentos: readonly DocumentoDaRecusa[];
  readonly simulacao?: SimulacaoDoFormulario;
  readonly simulacaoAtual?: SimulacaoDoFormulario;
}

/** Os documentos que a lista trouxe desde que a entrega das recusas chegou. */
function documentosDesdeAChegada(
  entrega: Signal<unknown>,
  atuais: Signal<readonly DocumentoDaRecusa[]>,
): Signal<readonly DocumentoDaRecusa[]> {
  return linkedSignal<
    { entrega: unknown; atuais: readonly DocumentoDaRecusa[] },
    readonly DocumentoDaRecusa[]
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
  vistos: readonly DocumentoDaRecusa[],
  lista: readonly DocumentoDaRecusa[],
): readonly DocumentoDaRecusa[] {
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
): Signal<readonly DocumentoDaRecusa[]> {
  const atuais = computed<readonly DocumentoDaRecusa[]>(() =>
    (avaliados()?.fases ?? []).flatMap((fase) => fase.documentos),
  );
  const vistos = documentosDesdeAChegada(entrega, atuais);
  return computed(() => [...atuais(), ...vistos()]);
}

type Localizacao = Pick<RecusaNoFormulario, 'formularioCodigo' | 'rotulo'>;

function localizarDocumento(
  campo: string,
  documentos: readonly DocumentoDaRecusa[],
): Localizacao | null {
  const documento = documentos.find((d) => apontaODocumento(campo, d));
  return documento?.formularioCodigo
    ? { formularioCodigo: documento.formularioCodigo, rotulo: documento.nome }
    : null;
}

function localizar(
  erro: RecusaRecebida,
  { formularios, documentos }: ReferenciasDasRecusas,
): Localizacao | null {
  if (ehCampoDeDocumento(erro.campo)) return localizarDocumento(erro.campo, documentos);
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
  const ocorrencia = localizarRecusaDaOcorrencia(erro.campo, referencias.formularios, {
    simulacao: referencias.simulacao,
  });
  if (ocorrencia === undefined) return undefined;
  const atual = ocorrencia && atualizarRotulo(ocorrencia, referencias);
  return atual ? { ...erro, ...atual } : semLocalizacao(erro, referencias);
}

function atualizarRotulo(
  ocorrencia: NonNullable<ReturnType<typeof localizarRecusaDaOcorrencia>>,
  referencias: ReferenciasDasRecusas,
) {
  return referencias.simulacaoAtual
    ? atualizarRecusaDaOcorrencia(ocorrencia, referencias.simulacaoAtual)
    : ocorrencia;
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

function ligar(erro: RecusaRecebida, referencias: ReferenciasDasRecusas): RecusaNoFormulario {
  const ocorrencia = ligarOcorrencia(erro, referencias);
  if (ocorrencia) return ocorrencia;
  const achada = localizar(erro, referencias);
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
  const ligados = erros.map((erro) => ligar(erro, referencias));
  const [gerais, localizados] = separarRecusas(ligados);
  const porFormulario = agruparPorFormulario(localizados);
  return {
    itens: ligados,
    gerais,
    porFormulario,
    primeiro: localizados[0]?.formularioCodigo ?? null,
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
