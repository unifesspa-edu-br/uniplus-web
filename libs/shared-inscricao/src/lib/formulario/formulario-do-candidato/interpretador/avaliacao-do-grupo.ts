import { anosCompletos } from '../derivados-do-sistema';

import type {
  EntradaDaAvaliacao,
  GrupoAvaliadoInterno,
  ItemAvaliado,
  OcorrenciaAvaliadaInterna,
  OcorrenciaRespondida,
} from './avaliacao-interna';
import {
  avaliarItem,
  type ContextoDaPagina,
  type ContextoDoItem,
  obrigatorioSeVisivel,
  opcionalEmPaginaConcluida,
} from './avaliacao-do-item';
import type { DefinicaoPagina, DefinicaoGrupo, DefinicaoItem } from './definicao-do-formulario';
import {
  e,
  type EstadoDoDado,
  FALSO,
  type DadoResolvido,
  type Dados,
  INDETERMINADO,
  NAO_APLICAVEL,
  NAO_INFORMADO,
  RESOLVIDO,
  resolvido,
  type Ternario,
  VERDADEIRO,
} from './logica';
import { ehParentescoDoCandidato, DADO_PARENTESCO } from './ocorrencia-do-candidato';
import { avaliarOuVerdadeiro } from './predicado';

type FabricaDoGrupo = (
  estado: EstadoDoDado,
  ocorrencias: readonly OcorrenciaAvaliadaInterna[],
  contagemValida?: boolean,
  ocorrenciaDoCandidatoValida?: boolean,
) => GrupoAvaliadoInterno;

type ContextoDosSubitens = ContextoDoItem & { dados: Map<string, DadoResolvido> };

interface ContextoDoGrupo {
  readonly pagina: DefinicaoPagina;
  readonly grupo: DefinicaoGrupo;
  readonly entrada: EntradaDaAvaliacao;
  readonly dados: Dados;
  readonly obrigatorio: Ternario;
  readonly avaliacao: FabricaDoGrupo;
}

/**
 * O grupo e, se aparece e foi respondido, cada ocorrência com os dados do candidato e os subitens
 * anteriores dela. A contagem fora do mínimo e do máximo, e a lista do grupo que inclui o candidato
 * sem exatamente uma ocorrência dele, não valem como resposta.
 */
export function avaliarGrupo(
  pagina: DefinicaoPagina,
  grupo: DefinicaoGrupo,
  entrada: EntradaDaAvaliacao,
  dados: Dados,
): GrupoAvaliadoInterno {
  const visivel = visibilidadeDoGrupo(pagina, grupo, dados);
  const obrigatorio = obrigatorioSeVisivel(visivel, grupo.obrigatoriedade, dados);
  const avaliacao = fabricaDoGrupo(pagina, grupo, { visivel, obrigatorio });

  if (visivel === FALSO) return avaliacao(NAO_APLICAVEL, []);
  if (visivel === INDETERMINADO) return avaliacao(INDETERMINADO, []);
  return avaliarOcorrenciasDoGrupo({ pagina, grupo, entrada, dados, obrigatorio, avaliacao });
}

function visibilidadeDoGrupo(
  pagina: DefinicaoPagina,
  grupo: DefinicaoGrupo,
  dados: Dados,
): Ternario {
  return e(avaliarOuVerdadeiro(pagina.exibicao, dados), avaliarOuVerdadeiro(grupo.exibicao, dados));
}

interface AparenciaDoGrupo {
  visivel: Ternario;
  obrigatorio: Ternario;
}

/** O grupo avaliado, com o que já se sabe dele; falta dizer o estado e as ocorrências. */
function fabricaDoGrupo(
  pagina: DefinicaoPagina,
  grupo: DefinicaoGrupo,
  aparencia: AparenciaDoGrupo,
): FabricaDoGrupo {
  return (estado, ocorrencias, contagemValida = true, ocorrenciaDoCandidatoValida = true) => ({
    codigo: grupo.codigo,
    paginaCodigo: pagina.codigo,
    ...aparencia,
    estado,
    contagemValida,
    ocorrenciaDoCandidatoValida,
    ocorrencias,
  });
}

function avaliarOcorrenciasDoGrupo(contexto: ContextoDoGrupo): GrupoAvaliadoInterno {
  const { grupo, entrada, obrigatorio, avaliacao } = contexto;
  const daPagina = contextoDaPagina(contexto);
  const semResposta = opcionalEmPaginaConcluida(obrigatorio, daPagina.paginaConcluida)
    ? NAO_INFORMADO
    : INDETERMINADO;
  const respondidas = entrada.grupos.get(grupo.codigo);
  if (!respondidas) return avaliacao(semResposta, []);
  const ocorrencias = respondidas.map((o) => avaliarOcorrencia(grupo, o, daPagina));
  const contagemValida = contagemDeOcorrenciasValida(grupo, obrigatorio, ocorrencias.length);
  const candidatoValido = ocorrenciaDoCandidatoValida(grupo, respondidas);
  if (!contagemValida || !candidatoValido)
    return avaliacao(semResposta, ocorrencias, contagemValida, candidatoValido);
  return avaliacao(estadoDoGrupoRespondido(obrigatorio, ocorrencias), ocorrencias);
}

function contextoDaPagina({ pagina, entrada, dados }: ContextoDoGrupo): ContextoDaPagina {
  return {
    paginaCodigo: pagina.codigo,
    paginaConcluida: entrada.paginasConcluidas.has(pagina.codigo),
    diaDoEnvio: entrada.diaDoEnvio,
    dataDaIdadeDaFamilia: entrada.dataDaIdadeDaFamilia,
    dataDaMaioridadeDaFamilia: entrada.dataDaMaioridadeDaFamilia
      ? (entrada.dataDaIdadeDaFamilia ?? entrada.dataDaMaioridadeDaFamilia)
      : undefined,
    dados,
  };
}

function ocorrenciaDoCandidatoValida(
  grupo: DefinicaoGrupo,
  respondidas: readonly OcorrenciaRespondida[],
): boolean {
  // A lista vazia, que só vale no grupo opcional, não tem ocorrência do candidato a conferir.
  return (
    !grupo.incluiCandidato || respondidas.length === 0 || temUmaOcorrenciaDoCandidato(respondidas)
  );
}

function contagemDeOcorrenciasValida(
  grupo: DefinicaoGrupo,
  obrigatorio: Ternario,
  quantas: number,
): boolean {
  return (
    (grupo.maximo === null || quantas <= grupo.maximo) &&
    (quantas >= grupo.minimo || (quantas === 0 && obrigatorio === FALSO))
  );
}

/**
 * A lista vazia é resposta: no opcional, não informado; no obrigatório de mínimo zero, a declaração
 * de que não há ocorrência.
 */
function estadoDoGrupoRespondido(
  obrigatorio: Ternario,
  ocorrencias: readonly OcorrenciaAvaliadaInterna[],
): EstadoDoDado {
  if (ocorrencias.length === 0) {
    if (obrigatorio === FALSO) return NAO_INFORMADO;
    return obrigatorio === VERDADEIRO ? RESOLVIDO : INDETERMINADO;
  }
  return ocorrencias.every((o) => o.estado === RESOLVIDO) ? RESOLVIDO : INDETERMINADO;
}

function temUmaOcorrenciaDoCandidato(ocorrencias: readonly OcorrenciaRespondida[]): boolean {
  return (
    ocorrencias.filter((o) => ehParentescoDoCandidato(o.respostas.get(DADO_PARENTESCO))).length ===
    1
  );
}

/** Os subitens em ordem, cada um com os dados do candidato e os subitens anteriores da mesma ocorrência. */
function avaliarOcorrencia(
  grupo: DefinicaoGrupo,
  ocorrencia: OcorrenciaRespondida,
  contextoDaPagina: ContextoDaPagina,
): OcorrenciaAvaliadaInterna {
  const { itens, dados } = avaliarSubitensEmOrdem(grupo, ocorrencia, contextoDaPagina);
  const estado = estadoDaOcorrencia(dados);
  return { id: ocorrencia.id, itens, dados, estado };
}

function avaliarSubitensEmOrdem(
  grupo: DefinicaoGrupo,
  ocorrencia: OcorrenciaRespondida,
  contextoDaPagina: ContextoDaPagina,
): { itens: ItemAvaliado[]; dados: Map<string, DadoResolvido> } {
  const dados = new Map<string, DadoResolvido>();
  const contextoDoItem = contextoDosSubitens(contextoDaPagina);
  const itens: ItemAvaliado[] = [];
  for (const subitem of grupo.subitens) {
    calcularIdadeDaOcorrencia(ocorrencia, contextoDoItem, dados);
    itens.push(avaliarSubitem(subitem, ocorrencia, contextoDoItem, dados));
  }
  calcularIdadeDaOcorrencia(ocorrencia, contextoDoItem, dados);
  return { itens, dados };
}

function calcularIdadeDaOcorrencia(
  ocorrencia: OcorrenciaRespondida,
  contexto: ContextoDosSubitens,
  dados: Map<string, DadoResolvido>,
): void {
  const datas = [contexto.dataDaIdadeDaFamilia, contexto.dataDaMaioridadeDaFamilia];
  const codigos = ['IDADE_MEMBRO_FAMILIA', 'MAIOR_IDADE_MEMBRO_FAMILIA'];
  datas.forEach((data, indice) => {
    const idade = idadeDaOcorrencia(ocorrencia, contexto, dados, data);
    if (idade === null) return;
    const dado = resolvido(indice === 0 ? idade : idade >= 18);
    contexto.dados.set(codigos[indice], dado);
    dados.set(codigos[indice], dado);
  });
}

function idadeDaOcorrencia(
  ocorrencia: OcorrenciaRespondida,
  contexto: ContextoDosSubitens,
  dados: Dados,
  referencia: string | undefined,
): number | null {
  const proprio = ehParentescoDoCandidato(ocorrencia.respostas.get(DADO_PARENTESCO));
  const nascimento = proprio
    ? contexto.dados.get('DATA_NASCIMENTO')
    : dados.get('DATA_NASCIMENTO_MEMBRO_FAMILIA');
  if (!referencia || nascimento?.estado !== RESOLVIDO || typeof nascimento.valor !== 'string')
    return null;
  return anosCompletos(nascimento.valor, referencia);
}

function contextoDosSubitens(pagina: ContextoDaPagina): ContextoDosSubitens {
  return { ...pagina, visivelDoContentor: VERDADEIRO, dados: new Map(pagina.dados) };
}

function avaliarSubitem(
  subitem: DefinicaoItem,
  ocorrencia: OcorrenciaRespondida,
  contexto: ContextoDosSubitens,
  dados: Map<string, DadoResolvido>,
): ItemAvaliado {
  const { dado, avaliacao } = avaliarItem(
    subitem,
    ocorrencia.respostas.get(subitem.dadoCodigo),
    contextoDoNascimento(subitem, ocorrencia, contexto),
  );
  contexto.dados.set(subitem.dadoCodigo, dado);
  dados.set(subitem.dadoCodigo, dado);
  return avaliacao;
}

function contextoDoNascimento(
  subitem: DefinicaoItem,
  ocorrencia: OcorrenciaRespondida,
  contexto: ContextoDosSubitens,
): ContextoDosSubitens {
  const proprio = ehParentescoDoCandidato(ocorrencia.respostas.get(DADO_PARENTESCO));
  return proprio && subitem.dadoCodigo === 'DATA_NASCIMENTO_MEMBRO_FAMILIA'
    ? { ...contexto, visivelDoContentor: FALSO }
    : contexto;
}

function estadoDaOcorrencia(dados: Dados): EstadoDoDado {
  return [...dados.values()].some((f) => f.estado === INDETERMINADO) ? INDETERMINADO : RESOLVIDO;
}
