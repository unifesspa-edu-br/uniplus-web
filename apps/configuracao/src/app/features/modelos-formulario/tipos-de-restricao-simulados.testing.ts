import { TipoDeCampoCodigo, TipoRestricaoValorCodigo } from '@uniplus/shared-data/configuracao';
import type { HttpTestingController } from '@angular/common/http/testing';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';

/** Os nomes da resposta simulada da API: de propósito diferentes de qualquer texto escrito na tela. */
export const FAIXA = codigoComRotulo(
  TipoRestricaoValorCodigo.FAIXA_NUMERICA,
  'Intervalo numérico (da API)',
);
export const TAMANHO = codigoComRotulo(
  TipoRestricaoValorCodigo.TAMANHO_TEXTO,
  'Extensão do texto (da API)',
);
export const PERMITIDAS = codigoComRotulo(
  TipoRestricaoValorCodigo.OPCOES_PERMITIDAS,
  'Opções fixas (da API)',
);
export const DAS_RESPOSTAS = codigoComRotulo(
  TipoRestricaoValorCodigo.OPCOES_DAS_RESPOSTAS,
  'Opções vindas de respostas (da API)',
);
export const MUNICIPIOS = codigoComRotulo(
  TipoRestricaoValorCodigo.MUNICIPIOS_DA_UF,
  'Municípios de uma UF (da API)',
);
export const FAIXA_DE_DATA = codigoComRotulo(
  TipoRestricaoValorCodigo.FAIXA_DE_DATA,
  'Intervalo de datas (da API)',
);

/** O que a API oferece a cada tipo de campo, na ordem dela; endereço e sim ou não não têm restrição. */
export const TIPOS_DE_RESTRICAO_POR_CAMPO: Readonly<
  Record<
    `${TipoDeCampoCodigo}`,
    readonly { readonly codigo: `${TipoRestricaoValorCodigo}`; readonly rotulo: string }[]
  >
> = {
  [TipoDeCampoCodigo.NUMERO]: [FAIXA],
  [TipoDeCampoCodigo.SIM_OU_NAO]: [],
  [TipoDeCampoCodigo.ESCOLHA_UNICA]: [PERMITIDAS, DAS_RESPOSTAS],
  [TipoDeCampoCodigo.ESCOLHA_MULTIPLA]: [PERMITIDAS, DAS_RESPOSTAS],
  [TipoDeCampoCodigo.TEXTO]: [TAMANHO],
  [TipoDeCampoCodigo.DATA]: [FAIXA_DE_DATA],
  [TipoDeCampoCodigo.ENDERECO]: [],
  [TipoDeCampoCodigo.MUNICIPIO]: [MUNICIPIOS],
};

function tiposDoCampo(tipo: string) {
  return (
    Object.entries(TIPOS_DE_RESTRICAO_POR_CAMPO).find(([codigo]) => codigo === tipo)?.[1] ?? []
  );
}

const SEM_CORPO = { status: 500, statusText: 'Erro' };

/**
 * Responde os oito pedidos da lista de tipos de restrição, um por tipo de campo, com a lista
 * simulada; `falhando` faz todos recusarem.
 */
export function responderTiposDeRestricao(
  controller: HttpTestingController,
  { falhando = false }: { readonly falhando?: boolean } = {},
): void {
  const pedidos = controller.match((req) =>
    req.url.endsWith('/vocabularios/tipos-restricao-valor'),
  );
  for (const pedido of pedidos) {
    const tipo = pedido.request.params.get('tipoDeCampo') ?? '';
    if (falhando) pedido.flush('{}', SEM_CORPO);
    else pedido.flush(tiposDoCampo(tipo));
  }
}
