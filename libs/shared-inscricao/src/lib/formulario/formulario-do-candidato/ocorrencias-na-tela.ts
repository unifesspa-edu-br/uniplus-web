import { indiceDaOcorrenciaDoCandidato } from './interpretador/ocorrencia-do-candidato';
import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';
import type { DestinoDaRecusa, ErroDoServidor } from './formulario-do-candidato.model';
import type { CampoApresentado } from './formulario-do-candidato.model';
import {
  DADO_PARENTESCO,
  PROPRIO_CANDIDATO,
  titulosDasOcorrencias,
} from './interpretador/ocorrencia-do-candidato';
import type {
  CampoAvaliado,
  GrupoAvaliado,
  ItemDasRegras,
  OcorrenciaSimulada,
  ValorJson,
} from './interpretador/regras-do-formulario';
import type { CampoNoPasso, GrupoNoPasso, PassoDoFormulario } from './passos-do-formulario';

/** Uma ocorrência do grupo como a tela a mostra: o título, os campos que aparecem e as respostas dela. */
export interface OcorrenciaNaTela {
  readonly id: string;
  readonly titulo: string;
  readonly doCandidato: boolean;
  readonly campos: readonly CampoNoPasso[];
  readonly respostas: Readonly<Record<string, ValorJson>>;
}

/** Cada ocorrência com os campos que aparecem nela, na ordem do grupo. */
export function ocorrenciasNaTela(
  noPasso: GrupoNoPasso,
  lista: readonly OcorrenciaSimulada[],
  indiceDoCandidato: number | null,
): readonly OcorrenciaNaTela[] {
  const respostas = lista.map((o) => o.respostas);
  const titulos = titulosDasOcorrencias(noPasso.grupo.ocorrencias.incluiCandidato, respostas);
  return lista.map((ocorrencia, i) => ({
    id: ocorrencia.id,
    titulo: titulos[i],
    doCandidato: i === indiceDoCandidato,
    respostas: ocorrencia.respostas ?? {},
    campos: camposDaOcorrencia(noPasso, i, indiceDoCandidato),
  }));
}

interface ContextoDaOcorrencia {
  readonly doCandidato: boolean;
  readonly comCandidatoNaLista: boolean;
}

function camposDaOcorrencia(
  { grupo, avaliado, regras }: GrupoNoPasso,
  indice: number,
  indiceDoCandidato: number | null,
): CampoNoPasso[] {
  const avaliados = avaliadosDaOcorrencia(avaliado, indice);
  const contexto = {
    doCandidato: indice === indiceDoCandidato,
    comCandidatoNaLista: indiceDoCandidato !== null,
  };
  return [...grupo.subitens]
    .sort((a, b) => a.ordem - b.ordem)
    .flatMap((campo) => campoComRegra(campo, avaliados.get(campo.dadoCodigo), contexto, regras));
}

function avaliadosDaOcorrencia(
  avaliado: GrupoAvaliado,
  indice: number,
): ReadonlyMap<string, CampoAvaliado> {
  const campos = avaliado.ocorrencias.lista[indice]?.campos ?? [];
  return new Map(campos.map((c) => [c.dadoCodigo, c]));
}

function campoComRegra(
  campo: CampoApresentado,
  avaliado: CampoAvaliado | undefined,
  contexto: ContextoDaOcorrencia,
  regras: ReadonlyMap<string, ItemDasRegras>,
): CampoNoPasso[] {
  const noCampo = campoDaOcorrencia(campo, avaliado, contexto);
  return noCampo === null ? [] : [{ ...noCampo, regra: regras.get(campo.dadoCodigo) ?? null }];
}

function campoDaOcorrencia(
  campo: CampoApresentado,
  avaliado: CampoAvaliado | undefined,
  contexto: ContextoDaOcorrencia,
): Pick<CampoNoPasso, 'campo' | 'avaliado'> | null {
  // O parentesco da ocorrência do candidato é fixo: não se pergunta.
  if (contexto.doCandidato && campo.dadoCodigo === DADO_PARENTESCO) return null;
  if (!avaliado || avaliado.regras.visivel !== 'VERDADEIRO') return null;
  // Com o candidato já na lista, o parentesco dos outros integrantes não oferece o próprio candidato.
  if (!contexto.comCandidatoNaLista || campo.dadoCodigo !== DADO_PARENTESCO)
    return { campo, avaliado };
  return { campo: semOProprioCandidato(campo), avaliado: semOProprioCandidatoNasOpcoes(avaliado) };
}

function semOProprioCandidato(campo: CampoApresentado): CampoApresentado {
  return {
    ...campo,
    valoresSelecionaveis: campo.valoresSelecionaveis?.filter((v) => v.codigo !== PROPRIO_CANDIDATO),
  };
}

function semOProprioCandidatoNasOpcoes(avaliado: CampoAvaliado): CampoAvaliado {
  const { opcoes } = avaliado;
  if (!opcoes) return avaliado;
  return {
    ...avaliado,
    opcoes: { ...opcoes, codigos: opcoes.codigos?.filter((c) => c !== PROPRIO_CANDIDATO) },
  };
}

export function camposVisiveisDaOcorrencia(
  passos: readonly PassoDoFormulario[],
  simulacao: SimulacaoDoFormulario,
  codigo: string,
  posicao: number,
): readonly CampoNoPasso[] {
  const grupo = passos
    .flatMap((passo) => passo.grupos)
    .find((item) => item.grupo.codigo === codigo);
  if (!grupo) return [];
  return camposDoGrupoNaTela(grupo, simulacao.grupos?.[codigo] ?? [], posicao);
}

function camposDoGrupoNaTela(
  grupo: GrupoNoPasso,
  lista: readonly OcorrenciaSimulada[],
  posicao: number,
): readonly CampoNoPasso[] {
  const candidato = indiceDaOcorrenciaDoCandidato(
    grupo.grupo.ocorrencias.incluiCandidato,
    lista.map((ocorrencia) => ocorrencia.respostas),
  );
  return ocorrenciasNaTela(grupo, lista, candidato)[posicao]?.campos ?? [];
}

/** Resolve o destino atual sem alterar a classificação da recusa. */
export function campoVisivelDaRecusa(
  destino: DestinoDaRecusa,
  campos: readonly CampoNoPasso[],
): string | null {
  if (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia') return null;
  const dados = campos.map(({ campo }) => campo.dadoCodigo);
  const dado =
    destino.tipo === 'campo-da-ocorrencia' && dados.includes(destino.dado)
      ? destino.dado
      : dados[0];
  return `${destino.grupo}.${destino.identificador}${dado ? `.${dado}` : ''}`;
}

export function destinoAtualDaRecusa(
  campo: string,
  erros: readonly ErroDoServidor[],
  passos: readonly PassoDoFormulario[],
  simulacao: SimulacaoDoFormulario,
): string {
  const destino = erros.find((erro) => erro.campo === campo)?.destino;
  if (!destino || (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia'))
    return destino?.tipo === 'grupo' ? destino.grupo : campo;
  const posicao = posicaoDoDestino(simulacao, destino.grupo, destino.identificador);
  const campos = camposVisiveisDaOcorrencia(passos, simulacao, destino.grupo, posicao);
  const visivel = campoVisivelDaRecusa(destino, campos);
  return parteVisivelDaRecusa(campo, destino, visivel) ? campo : (visivel ?? campo);
}

function posicaoDoDestino(simulacao: SimulacaoDoFormulario, grupo: string, id: string): number {
  return (simulacao.grupos?.[grupo] ?? []).findIndex((ocorrencia) => ocorrencia.id === id);
}

export function parteVisivelDaRecusa(
  campo: string,
  destino: DestinoDaRecusa,
  visivel: string | null,
): boolean {
  return (
    destino.tipo === 'campo-da-ocorrencia' &&
    visivel === `${destino.grupo}.${destino.identificador}.${destino.dado}` &&
    /^\.(bairro|logradouro)$/.test(campo.slice(visivel.length))
  );
}
