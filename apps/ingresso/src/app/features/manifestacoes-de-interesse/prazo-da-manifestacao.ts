import type { DefinirPrazoDaManifestacaoRequest } from '@uniplus/shared-data/selecao';
import { campoDoInstante, instanteDoCampo } from '@uniplus/shared-utils';

/** `AAAA-MM-DDTHH:mm`: os campos vão até o minuto. */
const TAMANHO_ATE_O_MINUTO = 16;

/** O início e o fim como os campos os guardam, na hora de Belém. */
export interface CamposDoPrazo {
  readonly inicio: string;
  readonly fim: string;
}

/** O que os campos mostraram ao ser preenchidos e o texto da API de que cada um saiu. */
export interface PrazoPreenchido {
  readonly campos: CamposDoPrazo;
  readonly textos: DefinirPrazoDaManifestacaoRequest;
}

function ateOMinuto(valor: string): string {
  return valor.slice(0, TAMANHO_ATE_O_MINUTO);
}

export function preenchimentoDoPrazo({
  inicio,
  fim,
}: DefinirPrazoDaManifestacaoRequest): PrazoPreenchido {
  return {
    campos: {
      inicio: ateOMinuto(campoDoInstante(inicio)),
      fim: ateOMinuto(campoDoInstante(fim)),
    },
    textos: { inicio, fim },
  };
}

function instante(campo: string): string {
  return instanteDoCampo(campo) ?? '';
}

/** Início e fim iguais na tela são o mesmo instante. */
function fimDoPedido(digitado: CamposDoPrazo, mantido: string | undefined): string {
  if (digitado.fim === digitado.inicio) return instante(`${digitado.fim}:00`);
  return mantido ?? instante(`${digitado.fim}:59`);
}

/** O texto recebido da API para o campo que continua como foi preenchido. */
function textoMantido(
  qual: keyof CamposDoPrazo,
  digitado: CamposDoPrazo,
  preenchido: PrazoPreenchido | null,
): string | undefined {
  return digitado[qual] === preenchido?.campos[qual] ? preenchido.textos[qual] : undefined;
}

/**
 * O pedido a partir do que está nos campos. O campo não alterado devolve à API o texto recebido
 * dela, que tem mais precisão que o campo: depois de o prazo começar, outro início é recusado.
 */
export function pedidoDoPrazo(
  campos: CamposDoPrazo,
  preenchido: PrazoPreenchido | null,
): DefinirPrazoDaManifestacaoRequest {
  const digitado = { inicio: ateOMinuto(campos.inicio), fim: ateOMinuto(campos.fim) };
  const inicio = textoMantido('inicio', digitado, preenchido);
  const fim = textoMantido('fim', digitado, preenchido);
  if (inicio !== undefined && fim !== undefined) return { inicio, fim };
  return { inicio: inicio ?? instante(digitado.inicio), fim: fimDoPedido(digitado, fim) };
}
