import type {
  ProdutoPrevistoDto,
  PedidoDeRetificacao,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { PapelDaPublicacaoPrevistaCodigo } from '@uniplus/shared-data/selecao';
import { documentoDaVersao } from './retificacao.testing';
import { item, previstos } from '../publicacoes/publicacoes-do-processo.page.testing';

export const ciclo = {
  faseChave: 'fase',
  etapaChave: null,
  atoCodigo: 'RESULTADO',
  papel: PapelDaPublicacaoPrevistaCodigo.PRELIMINAR,
};

export function produto(sobrescritas: Partial<ProdutoPrevistoDto> = {}): ProdutoPrevistoDto {
  return item('produto', { tipoCodigo: 'Resultado', tipoNome: null, ...sobrescritas });
}

export function consulta(
  itens: readonly ProdutoPrevistoDto[] = [],
  versao = 3,
): ProdutosPrevistosDoProcessoDto {
  return { ...previstos(...itens), numeroDaVersao: versao };
}

export function pedidoDeRetificacao(): PedidoDeRetificacao {
  return {
    configuracao: documentoDaVersao('Processo'),
    motivo: 'Correção',
    documentoEditalId: 'documento',
    ato: {
      tipoAtoCodigo: 'PORTARIA',
      orgao: 'Reitoria',
      serie: '1',
      ano: 2027,
      dataDoAto: '2027-01-15',
      assinante: 'Reitoria',
    },
  };
}
