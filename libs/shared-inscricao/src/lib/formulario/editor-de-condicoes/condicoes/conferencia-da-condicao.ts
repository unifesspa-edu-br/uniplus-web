import { comparaComLista, ehNegacao } from '../../formulario-do-candidato/interpretador/predicado';
import { DadoEscolhivel, rotuloDoValor } from './dados-escolhiveis';
import {
  CondicaoDeDado,
  VALOR_FALSO,
  VALOR_VERDADEIRO,
  valorEscalarDe,
  valoresDeListaDe,
} from './valor-da-condicao';

/**
 * O que a condição alcança, na prosa que o operador lê antes de gravar.
 *
 * É o que torna consciente a escolha entre "não é feminino" e "é masculino": a primeira
 * também alcança quem declarou qualquer outro valor do domínio, e quem escreve a regra
 * precisa ver isso na tela, não descobrir depois pela reclamação de um candidato.
 */
export function alcanceDaCondicao(condicao: CondicaoDeDado, dado: DadoEscolhivel): string {
  if (dado.tipoDominio === 'BOOLEANO') return alcanceBooleano(condicao);
  if (dado.valores.length === 0) return '';

  const escolhidos = valoresEscolhidos(condicao);
  if (escolhidos.length === 0) return '';

  const nega = ehNegacao(condicao.operador);
  const alcancados = dado.valores.filter((valor) => escolhidos.includes(valor) !== nega);

  if (alcancados.length === 0) return 'Não alcança valor nenhum do domínio declarado.';
  return `Alcança ${alcancados.map((valor) => rotuloDoValor(dado, valor)).join(', ')}.`;
}

function valoresEscolhidos(condicao: CondicaoDeDado): readonly string[] {
  return comparaComLista(condicao.operador)
    ? valoresDeListaDe(condicao)
    : [valorEscalarDe(condicao)].filter((valor) => valor !== '');
}

/**
 * O que a condição sobre um dado de sim-ou-não alcança, dito por extenso.
 *
 * "não é não" é o que o operador acaba de declarar quando escolhe "não" com a comparação
 * negada, e ler isso de volta em prosa é o que evita a dupla negação passar despercebida.
 */
function alcanceBooleano(condicao: CondicaoDeDado): string {
  const escolhido = valorEscalarDe(condicao);
  if (escolhido !== VALOR_VERDADEIRO && escolhido !== VALOR_FALSO) return '';

  const nega = condicao.operador === 'DIFERENTE';
  const afirmativo = (escolhido === VALOR_VERDADEIRO) !== nega;
  return afirmativo ? 'Alcança quem respondeu que sim.' : 'Alcança quem respondeu que não.';
}

/**
 * O que impede UMA condição de ser gravada, ou `null` quando ela está íntegra. Espelha o
 * validador do domínio: dado fora do vocabulário, operador que o domínio não admite, valor
 * ausente e valor fora do domínio declarado.
 */
export function problemaDaCondicao(
  condicao: CondicaoDeDado,
  dadosPorCodigo: ReadonlyMap<string, DadoEscolhivel>,
  nomeNoCatalogo: ReadonlyMap<string, string> = new Map(),
): string | null {
  // Dado ainda não escolhido não é dado desconhecido: dizer que o dado "" não está no
  // catálogo manda procurar no cadastro o que só falta selecionar na tela.
  if (condicao.dado.trim() === '') return 'escolha o dado do candidato';
  const dado = dadosPorCodigo.get(condicao.dado);
  if (dado === undefined) return problemaDoDadoAusente(condicao.dado, nomeNoCatalogo);
  if (!dado.operadoresAdmitidos.some((opcao) => opcao.codigo === condicao.operador)) {
    return `"${dado.nome}" não admite a comparação escolhida`;
  }
  return problemaDoValor(condicao, dado);
}

function problemaDoDadoAusente(codigo: string, nomeNoCatalogo: ReadonlyMap<string, string>) {
  const nome = nomeNoCatalogo.get(codigo);
  return nome === undefined
    ? `o dado "${codigo}" não está no catálogo`
    : `"${nome}" não tem valor nenhum ofertado por este processo`;
}

/**
 * A gramática exata de número inteiro do JSON: zero à esquerda não é número JSON válido. O domínio
 * numérico recusa decimal; sem esta conferência o valor viajava e voltava recusado pelo servidor,
 * falando de um tipo que a tela não expõe — um `018` aprovado aqui voltaria como recusa de TIPO,
 * uma mensagem sobre JSON para quem só pôs um zero a mais.
 */
const INTEIRO_DO_JSON = /^-?(0|[1-9]\d*)$/;

function problemaDoValor(condicao: CondicaoDeDado, dado: DadoEscolhivel): string | null {
  const escolhidos = valoresEscolhidos(condicao);
  if (escolhidos.length === 0) return `"${dado.nome}" está sem valor`;
  if (dado.tipoDominio === 'NUMERICO' && !INTEIRO_DO_JSON.test(escolhidos[0])) {
    return `"${dado.nome}" aceita número inteiro`;
  }
  return problemaDoDominio(dado, escolhidos);
}

function problemaDoDominio(dado: DadoEscolhivel, escolhidos: readonly string[]): string | null {
  const foraDoDominio =
    dado.valores.length === 0 ? [] : escolhidos.filter((valor) => !dado.valores.includes(valor));
  return foraDoDominio.length > 0
    ? `"${dado.nome}" cita ${foraDoDominio.join(', ')}, fora do domínio declarado`
    : null;
}

/**
 * Os problemas de uma lista de condições, na ordem. `ignorados` são os dados que outro
 * controle da tela confere por conta própria.
 */
export function problemasDeCondicoes(
  condicoes: readonly CondicaoDeDado[],
  dadosPorCodigo: ReadonlyMap<string, DadoEscolhivel>,
  nomeNoCatalogo: ReadonlyMap<string, string> = new Map(),
  ignorados: readonly string[] = [],
): readonly string[] {
  return condicoes
    .filter((condicao) => !ignorados.includes(condicao.dado))
    .map((condicao) => problemaDaCondicao(condicao, dadosPorCodigo, nomeNoCatalogo))
    .filter((problema): problema is string => problema !== null);
}
