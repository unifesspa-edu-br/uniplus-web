import {
  campoDaRecusa,
  type CampoDoPreenchimento,
} from '../../shared/preenchimento-das-vagas/campo-da-recusa-do-preenchimento';

const PARTE_DO_PREENCHIMENTO: Readonly<Record<Extract<CampoDoPreenchimento, string>, string>> = {
  ocupacao: 'Regra de ocupação das vagas',
  ordem: 'Ordem de ocupação',
  quadro: 'Quadro de remanejamento',
  'regra-do-quadro': 'Regra do quadro de remanejamento',
  momento: 'Momento do remanejamento',
  geral: 'Preenchimento das vagas',
};

/** O nome na tela da parte do preenchimento que o `field` aponta; as linhas contam a partir de 1. */
export function lugarNoPreenchimento(campo: string): string {
  const parte = campoDaRecusa(campo);
  if (typeof parte === 'string') return PARTE_DO_PREENCHIMENTO[parte];
  return `${PARTE_DO_PREENCHIMENTO[parte.linha]}, linha ${parte.indice + 1}`;
}

const CAMPO_DAS_OPCOES: ReadonlyMap<string, string> = new Map([
  ['numero', 'Número de opções de curso'],
  ['indicaCursoDaListaDeEspera', 'O edital pede o curso da lista de espera'],
]);

const CAMPO_DA_OFERTA: ReadonlyMap<string, string> = new Map([
  ['vagasOfertadasBase', 'Total de vagas'],
  ['percentualDaReservaLegal', 'Percentual de reserva'],
  ['regraDistribuicaoCodigo', 'Regra de distribuição'],
  ['regraDistribuicaoVersao', 'Regra de distribuição'],
  ['regraAjusteCodigo', 'Regra de ajuste'],
  ['regraAjusteVersao', 'Regra de ajuste'],
  ['referenciaReservaDemograficaId', 'Referência de reserva demográfica'],
  ['modalidadeIds', 'Modalidades oferecidas'],
  ['quadro', 'Quadro de vagas'],
]);

const DA_OFERTA = /^distribuicaoVagas\[(\d+)\](?:\.(\w+))?/;

/**
 * O nome na tela do campo das opções de curso ou da distribuição que o `field` aponta. `ofertas`
 * são os rótulos na ordem em que o pedido as enviou, que é a posição que o `field` traz.
 */
export function lugarNaDistribuicao(campo: string, ofertas: readonly string[]): string {
  const dasOpcoes = CAMPO_DAS_OPCOES.get(campo);
  if (dasOpcoes !== undefined) return dasOpcoes;
  const [, posicao, nome = ''] = DA_OFERTA.exec(campo) ?? [];
  const oferta = ofertas[Number(posicao)];
  if (oferta === undefined) return 'Distribuição de vagas';
  const rotulo = CAMPO_DA_OFERTA.get(nome);
  return rotulo === undefined ? oferta : `${oferta} — ${rotulo}`;
}
