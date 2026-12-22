import type {
  ExigenciaDeDocumento,
  ExigenciasDoRascunho,
  RegraDeComprovacao,
} from '../../processo-seletivo.models';

import { APLICABILIDADE_GERAL } from './exigencias-documentais';

/** Uma exigência com o que decide se o arquivo enviado em uma serve à outra. */
export interface ExigenciaCobrada {
  readonly identificadorNoRascunho: string;
  readonly documento: ExigenciaDeDocumento;
  /** O que `exigenciaDeEnvioChave` guarda para indicá-la; `null` enquanto não pode ser indicada. */
  readonly referencia: string | null;
  readonly apresentacoes: number;
  /** Como as apresentações se distinguem, em forma comparável; `null` quando não se distinguem. */
  readonly distincao: string | null;
  readonly emGrupoDeQuantidadeMinima: boolean;
  readonly repete: boolean;
}

export interface EnvioPossivel {
  readonly dependente: ExigenciaCobrada;
  readonly lista: readonly ExigenciaCobrada[];
  readonly coletaInscricao: boolean;
  /** O formulário em que a exigência é apresentada; `null` enquanto não está definido. */
  readonly formularioDe: (documento: ExigenciaDeDocumento) => string | null;
}

type Referencia = (regra: RegraDeComprovacao, documento: ExigenciaDeDocumento) => string | null;

interface Heranca {
  readonly emGrupoDeQuantidadeMinima: boolean;
  readonly repete: boolean;
}

const SEM_HERANCA: Heranca = { emGrupoDeQuantidadeMinima: false, repete: false };

/** Todas as exigências, em qualquer grupo, com a cobrança que os grupos acima lhes impõem. */
export function exigenciasCobradas(
  exigencias: ExigenciasDoRascunho,
  referenciaDe: Referencia = (_regra, documento) => documento.chave,
): readonly ExigenciaCobrada[] {
  return cobradasEm(exigencias.regrasDeComprovacao, SEM_HERANCA, referenciaDe);
}

function cobradasEm(
  regras: readonly RegraDeComprovacao[],
  heranca: Heranca,
  referenciaDe: Referencia,
): readonly ExigenciaCobrada[] {
  return regras.flatMap((regra) => {
    const atual = herancaDe(regra, heranca);
    if (regra.forma !== 'DOCUMENTO') return cobradasEm(regra.itens ?? [], atual, referenciaDe);
    if (regra.documento === null) return [];
    return [cobrada(regra, regra.documento, atual, referenciaDe)];
  });
}

function herancaDe(regra: RegraDeComprovacao, anterior: Heranca): Heranca {
  return {
    emGrupoDeQuantidadeMinima:
      anterior.emGrupoDeQuantidadeMinima || regra.forma === 'QUANTIDADE_MINIMA_DE_ITENS',
    repete: anterior.repete || regra.grupoDoFormularioParaRepeticao !== null,
  };
}

function cobrada(
  regra: RegraDeComprovacao,
  documento: ExigenciaDeDocumento,
  heranca: Heranca,
  referenciaDe: Referencia,
): ExigenciaCobrada {
  return {
    ...heranca,
    identificadorNoRascunho: regra.identificadorNoRascunho,
    documento,
    referencia: referenciaDe(regra, documento),
    apresentacoes: regra.quantidadeMinima ?? 1,
    distincao: distincaoDe(regra),
  };
}

function distincaoDe(regra: RegraDeComprovacao): string | null {
  const { criterioDeDistincao, dataReferencia, ocorrenciasEsperadas } = regra;
  if (criterioDeDistincao === null) return null;
  return JSON.stringify([criterioDeDistincao, dataReferencia, ocorrenciasEsperadas]);
}

/** Se `outra` usa o arquivo enviado em `recebedora`, por qualquer dos nomes que o campo guarda. */
function indica(outra: ExigenciaCobrada, recebedora: ExigenciaCobrada): boolean {
  const indicada = outra.documento.exigenciaDeEnvioChave;
  if (indicada === null) return false;
  return [
    recebedora.referencia,
    recebedora.documento.chave,
    recebedora.identificadorNoRascunho,
  ].includes(indicada);
}

/** A exigência que o valor do campo aponta; `null` quando ela não está na lista. */
export function exigenciaIndicada(
  valor: string,
  lista: readonly ExigenciaCobrada[],
): ExigenciaCobrada | null {
  const nomes = (item: ExigenciaCobrada) => [
    item.referencia,
    item.documento.chave,
    item.identificadorNoRascunho,
  ];
  return lista.find((item) => nomes(item).includes(valor)) ?? null;
}

export function usamOArquivoDe(
  recebedora: ExigenciaCobrada,
  lista: readonly ExigenciaCobrada[],
): readonly ExigenciaCobrada[] {
  return lista.filter(
    (outra) =>
      outra.identificadorNoRascunho !== recebedora.identificadorNoRascunho &&
      indica(outra, recebedora),
  );
}

/** Se a fase tem outra exigência do mesmo tipo de documento: sem ela não há o que escolher. */
export function haOutraDoMesmoTipo({ dependente, lista }: EnvioPossivel): boolean {
  return lista.some(
    (outra) =>
      outra.identificadorNoRascunho !== dependente.identificadorNoRascunho &&
      outra.documento.tipoDocumentoId === dependente.documento.tipoDocumentoId &&
      outra.documento.faseCodigo === dependente.documento.faseCodigo,
  );
}

/**
 * As exigências que o servidor aceita como a que recebe o arquivo, em qualquer fase. Quem decide
 * a gravação é ele; isto é ajuda à escolha.
 */
function aceitasPeloServidor(envio: EnvioPossivel): readonly ExigenciaCobrada[] {
  const { dependente, lista, coletaInscricao } = envio;
  if (coletaInscricao || dependente.repete) return [];
  if (usamOArquivoDe(dependente, lista).length > 0) return [];
  return lista.filter(
    (outra) =>
      recebeOProprioArquivo(outra, dependente) &&
      mesmoDocumentoEFormulario(outra, envio) &&
      alcancaEGarante(outra, dependente),
  );
}

/** As que a escolha oferece: as aceitas da mesma fase. */
export function podemReceberOArquivo(envio: EnvioPossivel): readonly ExigenciaCobrada[] {
  const { faseCodigo } = envio.dependente.documento;
  return aceitasPeloServidor(envio).filter((outra) => outra.documento.faseCodigo === faseCodigo);
}

function recebeOProprioArquivo(outra: ExigenciaCobrada, dependente: ExigenciaCobrada): boolean {
  return (
    outra.identificadorNoRascunho !== dependente.identificadorNoRascunho &&
    outra.referencia !== null &&
    outra.documento.exigenciaDeEnvioChave === null
  );
}

function mesmoDocumentoEFormulario(
  { documento }: ExigenciaCobrada,
  { dependente, formularioDe }: EnvioPossivel,
): boolean {
  const formulario = formularioDe(documento);
  return (
    documento.tipoDocumentoId === dependente.documento.tipoDocumentoId &&
    formulario !== null &&
    formulario === formularioDe(dependente.documento)
  );
}

function alcancaEGarante(outra: ExigenciaCobrada, dependente: ExigenciaCobrada): boolean {
  const alcancaTodos =
    outra.documento.aplicabilidade === APLICABILIDADE_GERAL &&
    !outra.emGrupoDeQuantidadeMinima &&
    !outra.repete;
  return (
    alcancaTodos &&
    outra.apresentacoes >= dependente.apresentacoes &&
    (dependente.distincao === null || dependente.distincao === outra.distincao)
  );
}

/** O que a tela mostra do envio de uma exigência. */
export interface SituacaoDoEnvio {
  /** O que o campo guarda; vazio no envio próprio. */
  readonly valor: string;
  readonly indicada: ExigenciaCobrada | null;
  /** Se a indicada atende ao servidor, inclusive a de outra fase, que a tela não oferece. */
  readonly indicadaAceita: boolean;
  readonly candidatas: readonly ExigenciaCobrada[];
  readonly dependentes: readonly ExigenciaCobrada[];
  readonly haOutraDoMesmoTipo: boolean;
  readonly coletaInscricao: boolean;
}

export function situacaoDoEnvio(envio: EnvioPossivel, valor: string | null): SituacaoDoEnvio {
  const indicada = valor === null ? null : exigenciaIndicada(valor, envio.lista);
  return {
    valor: valor ?? '',
    indicada,
    indicadaAceita: indicada !== null && aceitasPeloServidor(envio).includes(indicada),
    candidatas: podemReceberOArquivo(envio),
    dependentes: usamOArquivoDe(envio.dependente, envio.lista),
    haOutraDoMesmoTipo: haOutraDoMesmoTipo(envio),
    coletaInscricao: envio.coletaInscricao,
  };
}

/** A explicação sob a escolha do envio, conforme o que está escolhido e o que há para escolher. */
export function ajudaDoEnvio(situacao: SituacaoDoEnvio, nomeDaIndicada: string): string {
  if (situacao.valor !== '') return ajudaDoVinculo(situacao, nomeDaIndicada);
  if (situacao.coletaInscricao) {
    return 'Na fase que coleta a inscrição, cada exigência pede o próprio arquivo.';
  }
  if (situacao.candidatas.length > 0) {
    return 'Se outra exigência já pede este mesmo arquivo, a pessoa o envia uma vez só.';
  }
  return (
    'Nenhuma outra exigência pode receber o arquivo desta. A que recebe precisa estar gravada, ' +
    'ser do mesmo documento e formulário, ser exigida de todo candidato, sem repetição, e pedir ' +
    'pelo menos a mesma quantidade de arquivos.'
  );
}

function ajudaDoVinculo({ indicada, indicadaAceita }: SituacaoDoEnvio, nome: string): string {
  if (indicada === null) {
    return 'A exigência que recebia o arquivo não está mais na lista. Escolha outra opção.';
  }
  return indicadaAceita
    ? `A pessoa não envia outro arquivo: o enviado em ${nome} vale para as duas exigências, ` +
        'e cada uma tem a própria decisão.'
    : `Confira: ${nome} não atende às condições para receber o arquivo desta exigência.`;
}
