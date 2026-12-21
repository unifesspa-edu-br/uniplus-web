import { OpcoesCondicionadas } from './tipos';

interface GrupoDeOpcoesEnviado {
  readonly quando?: unknown;
  readonly valores: readonly string[];
}

interface GrupoEnviado {
  readonly codigo: string;
  readonly subitens: readonly CampoEnviado[];
}

interface ElementoEnviado {
  readonly codigo: string;
}

interface TermoEnviado extends ElementoEnviado {
  readonly titulo?: string | null;
}

interface CampoEnviado {
  readonly dadoCodigo: string;
  readonly regras: { readonly restricoes?: readonly RestricaoEnviada[] | null };
}
interface RestricaoEnviada {
  readonly tipo: string;
  readonly entradas?: readonly GrupoDeOpcoesEnviado[] | null;
}
export interface ConteudoEnviadoParaRecusas {
  readonly itens?: readonly CampoEnviado[] | null;
  readonly grupos?: readonly GrupoEnviado[] | null;
  readonly paginas?: readonly ElementoEnviado[] | null;
  readonly termos?: readonly TermoEnviado[] | null;
}

/**
 * A recusa que aponta uma restrição do campo. A API aponta pela posição na lista enviada
 * (`restricoes[0].entradas[1].quando`), que muda quando o administrador remove uma restrição ou um
 * grupo depois da recusa; por isso ela é guardada pelo que não muda: o tipo da restrição — um por
 * campo — e o conteúdo do grupo de opções enviado. Nulo no grupo quando aponta a restrição inteira.
 */
export interface RecusaDaRestricao {
  readonly tipo: string;
  readonly grupo: string | null;
  readonly mensagem: string;
}

/** As recusas da API distribuídas pelo que a tela mostra: o item, a restrição dele, a página, ou o resumo. */
export interface RecusasDoConteudo {
  readonly porItem: ReadonlyMap<string, readonly string[]>;
  /** As que apontam uma restrição, pelo dado do campo — do item ou do campo de grupo. */
  readonly porRestricao: ReadonlyMap<string, readonly RecusaDaRestricao[]>;
  readonly porPagina: ReadonlyMap<string, readonly string[]>;
  readonly porTermo: ReadonlyMap<string, readonly string[]>;
  readonly porGrupo: ReadonlyMap<string, readonly string[]>;
  readonly gerais: readonly string[];
}

/**
 * Distribui as recusas pelo índice que a API aponta na lista enviada (`conteudo.itens[3].rotulo`).
 * A recusa sem índice — a do grafo, que cita o dado só na mensagem — vai para o resumo.
 */
export function distribuirRecusas(
  recusas: readonly Recusa[],
  enviado: ConteudoEnviadoParaRecusas,
  resolver: (campo: string) => DestinoDaRecusa = (campo) => destinoDaRecusa(campo, enviado),
): RecusasDoConteudo {
  const distribuicao = new DistribuicaoDasRecusas();
  for (const recusa of recusas) {
    distribuicao.receber(resolver(recusa.field), recusa);
  }
  return distribuicao.recusas();
}

type DestinoDaRecusa =
  | { readonly tipo: 'campo'; readonly campo: CampoEnviado }
  | { readonly tipo: 'grupo' | 'pagina'; readonly codigo: string }
  | { readonly tipo: 'termo'; readonly codigo: string; readonly titulo?: string | null }
  | { readonly tipo: 'geral' };

/** Onde a tela mostra a recusa, pelo índice que a API apontou na lista enviada. */
export function destinoDaRecusa(
  campo: string,
  enviado: ConteudoEnviadoParaRecusas,
): DestinoDaRecusa {
  const noGrupo = destinoNoGrupo(campo, enviado);
  if (noGrupo !== undefined) return noGrupo;
  const item = elementoApontado(campo, 'itens', enviado.itens ?? []);
  if (item !== undefined) return { tipo: 'campo', campo: item };
  const pagina = elementoApontado(campo, 'paginas', enviado.paginas ?? []);
  if (pagina !== undefined) return { tipo: 'pagina', codigo: pagina.codigo };
  const termo = elementoApontado(campo, 'termos', enviado.termos ?? []);
  return termo === undefined
    ? { tipo: 'geral' }
    : { tipo: 'termo', codigo: termo.codigo, titulo: termo.titulo };
}

function destinoNoGrupo(
  campo: string,
  enviado: ConteudoEnviadoParaRecusas,
): DestinoDaRecusa | undefined {
  const grupo = elementoApontado(campo, 'grupos', enviado.grupos ?? []);
  if (grupo === undefined) return undefined;
  // O campo do grupo tem código único no formulário: a recusa dele vai ao campo, como a de um item.
  const campoDoGrupo = elementoApontado(campo, 'subitens', grupo.subitens);
  return campoDoGrupo === undefined
    ? { tipo: 'grupo', codigo: grupo.codigo }
    : { tipo: 'campo', campo: campoDoGrupo };
}

interface Recusa {
  readonly field: string;
  readonly message: string;
}

class DistribuicaoDasRecusas {
  private readonly porItem = new Map<string, string[]>();
  private readonly porRestricao = new Map<string, RecusaDaRestricao[]>();
  private readonly porPagina = new Map<string, string[]>();
  private readonly porTermo = new Map<string, string[]>();
  private readonly porGrupo = new Map<string, string[]>();
  private readonly gerais: string[] = [];

  receber(destino: DestinoDaRecusa, recusa: Recusa): void {
    if (destino.tipo === 'campo') this.acumularNoCampo(destino.campo, recusa);
    else if (destino.tipo === 'geral') this.gerais.push(recusa.message);
    else if (destino.tipo === 'grupo') acumular(this.porGrupo, destino.codigo, recusa.message);
    else if (destino.tipo === 'pagina') acumular(this.porPagina, destino.codigo, recusa.message);
    else acumular(this.porTermo, destino.codigo, recusa.message);
  }

  recusas(): RecusasDoConteudo {
    const { porItem, porRestricao, porPagina, porTermo, porGrupo, gerais } = this;
    return { porItem, porRestricao, porPagina, porTermo, porGrupo, gerais };
  }

  /**
   * A recusa do campo vai à restrição que ela aponta — e ao grupo de opções, quando aponta um —, ou
   * ao campo quando não aponta restrição que o envio tenha.
   */
  private acumularNoCampo(enviado: CampoEnviado, recusa: Recusa): void {
    const apontada = restricaoApontada(enviado, recusa.field);
    if (apontada === undefined) {
      acumular(this.porItem, enviado.dadoCodigo, recusa.message);
      return;
    }
    acumular(
      this.porRestricao,
      enviado.dadoCodigo,
      recusaDaRestricaoApontada(apontada, recusa.message),
    );
  }
}

interface RestricaoApontada {
  readonly restricao: RestricaoEnviada;
  readonly grupo: GrupoDeOpcoesEnviado | undefined;
}

function restricaoApontada(enviado: CampoEnviado, field: string): RestricaoApontada | undefined {
  const apontada = /\.restricoes\[(\d+)\](?:\.entradas\[(\d+)\])?/iu.exec(field);
  if (apontada === null) return undefined;
  const restricao = (enviado.regras.restricoes ?? [])[Number(apontada[1])];
  if (restricao === undefined) return undefined;
  const grupo =
    apontada[2] === undefined ? undefined : (restricao.entradas ?? [])[Number(apontada[2])];
  return { restricao, grupo };
}

function recusaDaRestricaoApontada(
  { restricao, grupo }: RestricaoApontada,
  mensagem: string,
): RecusaDaRestricao {
  return {
    tipo: restricao.tipo,
    grupo: grupo === undefined ? null : chaveDoGrupoDeOpcoes(grupo),
    mensagem,
  };
}

/** O conteúdo do grupo de opções como chave: a condição como veio e os valores sem depender da ordem. */
function chaveDoGrupoDeOpcoes(grupo: GrupoDeOpcoesEnviado): string {
  return JSON.stringify({ quando: grupo.quando ?? null, valores: [...grupo.valores].sort() });
}

/** As recusas que apontam a restrição do tipo dado inteira, e não um grupo dela. */
export function recusasDaRestricao(
  recusas: readonly RecusaDaRestricao[],
  tipo: string,
): readonly string[] {
  return recusas
    .filter((recusa) => recusa.tipo === tipo && recusa.grupo === null)
    .map((recusa) => recusa.mensagem);
}

/**
 * As recusas do grupo de opções atual: as que apontaram, no envio, um grupo de mesmo conteúdo. O
 * grupo removido ou editado depois da recusa não tem mais a quem mostrá-la, e ela não migra para o
 * grupo que passou a ocupar a posição dele. Só as opções permitidas têm grupos.
 */
export function recusasDoGrupoDeOpcoes(
  recusas: readonly RecusaDaRestricao[],
  grupo: OpcoesCondicionadas,
): readonly string[] {
  const chave = chaveDoGrupoDeOpcoes(grupo);
  return recusas.filter((recusa) => recusa.grupo === chave).map((recusa) => recusa.mensagem);
}

function elementoApontado<T>(campo: string, lista: string, elementos: readonly T[]): T | undefined {
  const encontrado = new RegExp(`(?:^|\\.)${lista}\\[(\\d+)\\]`, 'iu').exec(campo);
  return encontrado === null ? undefined : elementos[Number(encontrado[1])];
}

function acumular<T>(mapa: Map<string, T[]>, chave: string, recusa: T): void {
  mapa.set(chave, [...(mapa.get(chave) ?? []), recusa]);
}
