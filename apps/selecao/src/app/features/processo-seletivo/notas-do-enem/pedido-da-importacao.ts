import type {
  GeracaoDeEnvioDto,
  LeiauteEscolhido,
  ParteDoEnvioDto,
  RetornoDoInep,
} from '@uniplus/shared-data/selecao';

/** O que a pessoa precisa informar para importar um retorno, na ordem em que a tela pede. */
export type FaltaNoPedido = 'parte' | 'leiaute' | 'arquivo';

/** O que a tela reúne antes de enviar: o envio em tela, a parte escolhida, o leiaute e o arquivo. */
export interface EscolhasDoPedido {
  readonly envio: GeracaoDeEnvioDto | null;
  /** O número da parte como o campo o guarda; vazio sem escolha. */
  readonly numeroDaParteEscolhida: string;
  readonly leiaute: LeiauteEscolhido | null;
  readonly arquivo: File | null;
}

export type ConferenciaDoPedido =
  | { readonly pedido: RetornoDoInep }
  | { readonly faltou: readonly FaltaNoPedido[] };

/** Com uma parte só ela já vale; com várias, vale a que a pessoa escolheu. */
export function parteEscolhida(
  envio: GeracaoDeEnvioDto | null,
  numeroDaParteEscolhida: string,
): ParteDoEnvioDto | null {
  if (envio === null) return null;
  if (envio.partes.length === 1) return envio.partes[0];
  return envio.partes.find((parte) => String(parte.numero) === numeroDaParteEscolhida) ?? null;
}

/**
 * Confere o pedido de importação: devolve o pedido pronto ou tudo o que falta, de uma vez, na
 * ordem da tela. Nenhuma falta esconde outra.
 */
export function conferirPedido(escolhas: EscolhasDoPedido): ConferenciaDoPedido {
  const { envio, leiaute, arquivo } = escolhas;
  const parte = parteEscolhida(envio, escolhas.numeroDaParteEscolhida);
  if (envio === null || parte === null || leiaute === null || arquivo === null) {
    return { faltou: faltasDoPedido(parte, leiaute, arquivo) };
  }
  return {
    pedido: { arquivo, leiaute, parte: { envioId: envio.id, numeroDaParte: parte.numero } },
  };
}

function faltasDoPedido(
  parte: ParteDoEnvioDto | null,
  leiaute: LeiauteEscolhido | null,
  arquivo: File | null,
): readonly FaltaNoPedido[] {
  const faltas: FaltaNoPedido[] = [];
  if (parte === null) faltas.push('parte');
  if (leiaute === null) faltas.push('leiaute');
  if (arquivo === null) faltas.push('arquivo');
  return faltas;
}
