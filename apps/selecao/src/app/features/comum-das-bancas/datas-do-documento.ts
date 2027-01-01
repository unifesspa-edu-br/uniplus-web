import { ResultadoDoDocumentoCodigo, SituacaoDaEntregaCodigo } from '@uniplus/shared-data/selecao';

/** As datas que o parecer pode pedir de um documento aceito, com os nomes que a API usa. */
export const DATAS_DO_DOCUMENTO = {
  dataDeEmissao: {
    rotulo: 'Data de emissão',
    falta: 'Informe a data de emissão do documento.',
  },
  dataDeVencimento: {
    rotulo: 'Data de vencimento',
    falta: 'Informe a data de vencimento do documento.',
  },
} as const;

export type CampoDeData = keyof typeof DATAS_DO_DOCUMENTO;

type Datas = Readonly<Record<CampoDeData, string>>;

interface EntregaComDatas {
  readonly situacao: { readonly codigo: string };
  readonly pedeDataDeEmissao?: boolean;
  readonly pedeDataDeVencimento?: boolean;
}

/** As datas que a exigência pede do documento, independentemente da entrega. */
export function datasPedidas(
  item: Pick<EntregaComDatas, 'pedeDataDeEmissao' | 'pedeDataDeVencimento'>,
): readonly CampoDeData[] {
  const pedidas = {
    dataDeEmissao: item.pedeDataDeEmissao,
    dataDeVencimento: item.pedeDataDeVencimento,
  };
  return (['dataDeEmissao', 'dataDeVencimento'] as const).filter((campo) => pedidas[campo]);
}

/** As datas a informar quando o documento é aceito: as que a exigência do edital pede dele. */
export function datasQuandoAceito(item: EntregaComDatas): readonly CampoDeData[] {
  if (item.situacao.codigo === SituacaoDaEntregaCodigo.NAO_ENTREGUE) return [];
  return datasPedidas(item);
}

export function ehCampoDeData(campo: string): campo is CampoDeData {
  return campo in DATAS_DO_DOCUMENTO;
}

/** A data está em tela quando a exigência a pede e o documento está como aceito. */
export function pedeAData(
  campos: readonly CampoDeData[],
  campo: CampoDeData,
  resultado: string | undefined,
): boolean {
  return resultado === ResultadoDoDocumentoCodigo.ACEITO && campos.includes(campo);
}

export function datasNoPedido(
  campos: readonly CampoDeData[],
  valores: Datas,
): Partial<Record<CampoDeData, string | null>> {
  return Object.fromEntries(campos.map((campo) => [campo, valores[campo] || null]));
}

export function datasQueFaltam(
  campos: readonly CampoDeData[],
  valores: Datas,
): Partial<Record<CampoDeData, string>> {
  const vazias = campos.filter((campo) => !valores[campo]);
  return Object.fromEntries(vazias.map((campo) => [campo, DATAS_DO_DOCUMENTO[campo].falta]));
}
