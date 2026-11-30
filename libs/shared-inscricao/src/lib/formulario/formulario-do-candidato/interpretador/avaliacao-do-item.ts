import type { ItemAvaliado } from './avaliacao-interna';
import type { DefinicaoItem, Obrigatoriedade } from './definicao-do-formulario';
import {
  e,
  estaVazia,
  FALSO,
  DADO_INDETERMINADO,
  DADO_NAO_APLICAVEL,
  DADO_NAO_INFORMADO,
  type DadoResolvido,
  type Dados,
  INDETERMINADO,
  resolvido,
  type Ternario,
  VERDADEIRO,
} from './logica';
import { avaliarOuVerdadeiro, avaliarPredicado } from './predicado';
import type { ValorJson } from './regras-do-formulario';
import { juntarOpcoes, type OpcoesDaRestricao, type Restricao } from './restricoes';

/** Onde o campo está: a seção, se já foi concluída, o dia do envio e os dados conhecidos até ele. */
export interface ContextoDaPagina {
  readonly paginaCodigo: string;
  readonly paginaConcluida: boolean;
  readonly diaDoEnvio: string | null;
  readonly dataDaIdadeDaFamilia?: string;
  readonly dataDaMaioridadeDaFamilia?: string;
  readonly dados: Dados;
}

export interface ContextoDoItem extends ContextoDaPagina {
  /** Se quem contém o campo (a seção ou o grupo) aparece. */
  readonly visivelDoContentor: Ternario;
  /** O campo de resposta fixa, que vem da conta, vale como está. */
  readonly fixo?: boolean;
}

export interface ItemResolvido {
  readonly dado: DadoResolvido;
  readonly avaliacao: ItemAvaliado;
}

interface Aparencia {
  readonly visivel: Ternario;
  readonly obrigatorio: Ternario;
  readonly opcoes: OpcoesDaRestricao | null;
}

/** Um campo — da seção ou da ocorrência —, visível quando quem o contém aparece e a exibição dele é verdadeira. */
export function avaliarItem(
  item: DefinicaoItem,
  resposta: ValorJson | undefined,
  contexto: ContextoDoItem,
): ItemResolvido {
  const aparencia = aparenciaDoItem(item, contexto);
  const concluir = (dado: DadoResolvido, violadas: readonly Restricao[] = []): ItemResolvido =>
    resolverItem(item, contexto, aparencia, { dado, violadas });
  if (aparencia.visivel === FALSO) return concluir(DADO_NAO_APLICAVEL);
  if (aparencia.visivel === INDETERMINADO) return concluir(DADO_INDETERMINADO);
  const conferida = conferirResposta(item, resposta, contexto);
  if (conferida.dado !== null) return concluir(conferida.dado);
  return concluir(dadoSemResposta(aparencia, contexto), conferida.violadas);
}

function aparenciaDoItem(item: DefinicaoItem, contexto: ContextoDoItem): Aparencia {
  const { dados } = contexto;
  const visivel = e(contexto.visivelDoContentor, avaliarOuVerdadeiro(item.exibicao, dados));
  const obrigatorio = obrigatorioSeVisivel(visivel, item.obrigatoriedade, dados);
  return { visivel, obrigatorio, opcoes: visivel === FALSO ? null : opcoesDoItem(item, dados) };
}

/** O opcional sem resposta em página concluída vale como não informado. */
export function opcionalEmPaginaConcluida(
  obrigatorio: Ternario,
  paginaConcluida: boolean,
): boolean {
  return obrigatorio === FALSO && paginaConcluida;
}

function dadoSemResposta(aparencia: Aparencia, contexto: ContextoDoItem): DadoResolvido {
  return opcionalEmPaginaConcluida(aparencia.obrigatorio, contexto.paginaConcluida)
    ? DADO_NAO_INFORMADO
    : DADO_INDETERMINADO;
}

/** Obrigatório só o que aparece; a obrigatoriedade já falsa decide mesmo com a exibição indeterminada. */
export function obrigatorioSeVisivel(
  visivel: Ternario,
  obrigatoriedade: Obrigatoriedade,
  dados: Dados,
): Ternario {
  const obrigatoria =
    obrigatoriedade.tipo === 'QUANDO'
      ? avaliarPredicado(obrigatoriedade.predicado, dados)
      : obrigatoriedade.tipo === 'SEMPRE'
        ? VERDADEIRO
        : FALSO;
  return e(visivel, obrigatoria);
}

/** As opções do campo que aparece ou pode aparecer: a interseção das restrições que limitam a escolha. */
function opcoesDoItem(item: DefinicaoItem, dados: Dados): OpcoesDaRestricao | null {
  return item.restricoesDaResposta
    .map((r) => r.opcoes(dados))
    .reduce<OpcoesDaRestricao | null>(
      (juntas, uma) => (uma === null ? juntas : juntas === null ? uma : juntarOpcoes(juntas, uma)),
      null,
    );
}

/**
 * Confere a resposta contra as restrições: o dado resolvido quando nenhuma é violada, e nulo quando
 * não há resposta que valha.
 */
interface RespostaConferida {
  dado: DadoResolvido | null;
  violadas: readonly Restricao[];
}

function conferirResposta(
  item: DefinicaoItem,
  resposta: ValorJson | undefined,
  contexto: ContextoDoItem,
): RespostaConferida {
  if (resposta === undefined || estaVazia(resposta)) return { dado: null, violadas: [] };
  const conferidas = restricoesConferidas(item, resposta, contexto);
  const violadas = conferidas
    .filter(({ atende }) => atende === FALSO)
    .map(({ restricao }) => restricao);
  const algumaIndeterminada = conferidas.some(({ atende }) => atende === INDETERMINADO);
  if (violadas.length > 0) return { dado: null, violadas };
  return { dado: algumaIndeterminada ? DADO_INDETERMINADO : resolvido(resposta), violadas };
}

function restricoesConferidas(item: DefinicaoItem, resposta: ValorJson, contexto: ContextoDoItem) {
  const { dados, diaDoEnvio } = contexto;
  return (contexto.fixo ? [] : item.restricoesDaResposta).map((restricao) => ({
    restricao,
    atende: restricao.avaliar(resposta, { dados, diaDoEnvio }),
  }));
}

/**
 * O impedimento se avalia com a resposta do próprio campo já resolvida: o campo oculto ou sem
 * resposta não impede, porque nenhuma condição se cumpre sobre ele.
 */
function resolverItem(
  item: DefinicaoItem,
  contexto: ContextoDoItem,
  aparencia: Aparencia,
  { dado, violadas }: { dado: DadoResolvido; violadas: readonly Restricao[] },
): ItemResolvido {
  const avaliacao: ItemAvaliado = {
    dadoCodigo: item.dadoCodigo,
    paginaCodigo: contexto.paginaCodigo,
    ...aparencia,
    restricoesVioladas: violadas.map((r) => r.tipo),
    impedido: impedimentoDoItem(item, contexto.dados, dado),
  };
  return { dado, avaliacao };
}

function impedimentoDoItem(item: DefinicaoItem, dados: Dados, dado: DadoResolvido): Ternario {
  return item.impedimento
    ? avaliarPredicado(item.impedimento, new Map(dados).set(item.dadoCodigo, dado))
    : FALSO;
}
