import type { NomesDeMunicipios } from '@uniplus/shared-ui/components';

import {
  type CampoApresentado,
  type DependenciasDaAvaliacao,
  type GrupoApresentado,
  type RespostaFixa,
} from './formulario-do-candidato.model';
import { type GrupoNoPasso, type PassoDoFormulario } from './passos-do-formulario';
import { titulosDasOcorrencias } from './interpretador/ocorrencia-do-candidato';
import type {
  OcorrenciaAvaliada,
  OcorrenciaSimulada,
  ValorJson,
} from './interpretador/regras-do-formulario';
import { respostaExibida } from './resposta-exibida';
import {
  chaveDaResposta,
  rotuloGravadoDa,
  type MunicipiosGravados,
} from './valor-de-municipio-gravado';

export interface LinhaDoFator {
  readonly rotulo: string;
  readonly valor: string;
}

/** O resumo do Fator na Revisão: o que foi respondido e a seção em que o candidato responde. */
export interface ResumoDoFator {
  readonly linhas: readonly LinhaDoFator[];
  readonly secao: { readonly chave: string; readonly titulo: string };
}

/** O que o resumo do Fator lê do formulário. */
export interface EntradaDoResumoDoFator {
  readonly respostas: Readonly<Record<string, ValorJson | undefined>>;
  readonly municipios: NomesDeMunicipios;
  readonly gravados: MunicipiosGravados;
  readonly dependencias: DependenciasDaAvaliacao | null | undefined;
  readonly ocorrencias?: Readonly<Record<string, readonly OcorrenciaSimulada[]>>;
  readonly fixas?: Readonly<Partial<Record<string, RespostaFixa>>>;
}

/**
 * O que o candidato respondeu sobre o Fator, com os rótulos do formulário. Os campos são os que a API
 * publica em `dependenciasDoFator`, sem código algum aqui: os do candidato pelo dado e os de grupo por
 * `GRUPO.DADO`, uma linha por ocorrência respondida. Entram só os que a seção mostra com as respostas
 * dadas, na ordem do formulário: o que deixou de valer por uma resposta anterior não aparece.
 * Nulo sem dependências, ou sem nenhuma respondida.
 */
export function resumoDoFator(
  passos: readonly PassoDoFormulario[],
  entrada: EntradaDoResumoDoFator,
): ResumoDoFator | null {
  const { dependencias } = entrada;
  if (!dependencias || (dependencias.dados.length === 0 && dependencias.grupos.length === 0))
    return null;
  const dados = new Set(dependencias.dados);
  return resumoDe(passos.map((passo) => linhasDoPasso(passo, dados, entrada)));
}

/** As linhas do Fator que um passo mostra. */
interface LinhasDoPasso {
  readonly passo: PassoDoFormulario;
  readonly linhas: readonly LinhaDoFator[];
}

function linhasDoPasso(
  passo: PassoDoFormulario,
  dados: ReadonlySet<string>,
  entrada: EntradaDoResumoDoFator,
): LinhasDoPasso {
  const linhas = [
    ...linhasDosCampos(passo, dados, entrada),
    ...linhasDosGrupos(passo, dados, entrada),
  ];
  return { passo, linhas };
}

/** Todas as linhas e, como seção do resumo, o primeiro passo que tem alguma. */
function resumoDe(porPasso: readonly LinhasDoPasso[]): ResumoDoFator | null {
  const primeiro = porPasso.find((p) => p.linhas.length > 0);
  if (!primeiro) return null;
  const { chave, titulo } = primeiro.passo;
  return { linhas: porPasso.flatMap((p) => p.linhas), secao: { chave, titulo } };
}

function linhasDosCampos(
  passo: PassoDoFormulario,
  dados: ReadonlySet<string>,
  entrada: EntradaDoResumoDoFator,
): LinhaDoFator[] {
  return passo.campos.flatMap(({ campo }) => {
    if (!dados.has(campo.dadoCodigo)) return [];
    const valor = valorDoCampo(campo, entrada);
    return valor === null ? [] : [{ rotulo: campo.apresentacao.rotulo, valor }];
  });
}

function valorDoCampo(campo: CampoApresentado, entrada: EntradaDoResumoDoFator): string | null {
  const fixa = entrada.fixas?.[campo.dadoCodigo];
  // A resposta fixa aparece como o campo a mostra (o CPF mascarado), nunca pelo valor.
  if (fixa) return fixa.exibicao || null;
  const chave = chaveDaResposta(campo.dadoCodigo);
  return textoDa(campo, entrada.respostas[campo.dadoCodigo], chave, entrada);
}

function linhasDosGrupos(
  passo: PassoDoFormulario,
  dados: ReadonlySet<string>,
  entrada: EntradaDoResumoDoFator,
): LinhaDoFator[] {
  return passo.grupos.flatMap((noPasso) => linhasDoGrupo(noPasso, dados, entrada));
}

function linhasDoGrupo(
  { grupo, avaliado }: GrupoNoPasso,
  dados: ReadonlySet<string>,
  entrada: EntradaDoResumoDoFator,
): LinhaDoFator[] {
  const lista = entrada.ocorrencias?.[grupo.codigo] ?? [];
  const respostas = lista.map((o) => o.respostas);
  const titulos = titulosDasOcorrencias(grupo.ocorrencias.incluiCandidato, respostas);
  return avaliado.ocorrencias.lista.flatMap((ocorrencia) => {
    const i = lista.findIndex((o) => o.id === ocorrencia.id);
    if (i < 0) return [];
    const doFator = { grupo, ocorrencia, titulo: titulos[i], resposta: lista[i] };
    return linhasDaOcorrencia(doFator, dados, entrada);
  });
}

/** Uma ocorrência do grupo: o título dela e as respostas, para rotular cada linha. */
interface OcorrenciaDoFator {
  readonly grupo: GrupoApresentado;
  readonly ocorrencia: OcorrenciaAvaliada;
  readonly titulo: string;
  readonly resposta: OcorrenciaSimulada;
}

function linhasDaOcorrencia(
  doFator: OcorrenciaDoFator,
  dados: ReadonlySet<string>,
  entrada: EntradaDoResumoDoFator,
): LinhaDoFator[] {
  const { grupo, ocorrencia } = doFator;
  const visiveis = new Set(
    ocorrencia.campos.filter((c) => c.regras.visivel === 'VERDADEIRO').map((c) => c.dadoCodigo),
  );
  return [...grupo.subitens]
    .sort((a, b) => a.ordem - b.ordem)
    .filter((s) => visiveis.has(s.dadoCodigo) && dados.has(`${grupo.codigo}.${s.dadoCodigo}`))
    .flatMap((subitem) => linhaDoSubitem(subitem, doFator, entrada));
}

function linhaDoSubitem(
  subitem: CampoApresentado,
  { grupo, ocorrencia, titulo, resposta }: OcorrenciaDoFator,
  entrada: EntradaDoResumoDoFator,
): LinhaDoFator[] {
  const chave = chaveDaResposta(subitem.dadoCodigo, { grupo: grupo.codigo, id: ocorrencia.id });
  const valor = textoDa(subitem, resposta.respostas?.[subitem.dadoCodigo], chave, entrada);
  const rotulo = `${grupo.rotulo} (${titulo}): ${subitem.apresentacao.rotulo}`;
  return valor === null ? [] : [{ rotulo, valor }];
}

function textoDa(
  campo: CampoApresentado,
  valor: ValorJson | undefined,
  chave: string,
  { municipios, gravados }: EntradaDoResumoDoFator,
): string | null {
  if (valor === undefined || valor === null || valor === '') return null;
  if (Array.isArray(valor) && valor.length === 0) return null;
  if (typeof valor === 'string' && campo.apresentacao.tipoDeCampo.codigo === 'MUNICIPIO')
    return rotuloGravadoDa(gravados, chave, valor) ?? municipios.rotulo(valor);
  return respostaExibida(campo, valor);
}
