import { describe, expect, it } from 'vitest';
import { SugestaoNaApuracaoCodigo } from '@uniplus/shared-data/selecao';
import { FILTRO_PADRAO_DAS_DECISOES, filtroEhPadrao } from './filtro-das-decisoes';

describe('filtro das decisões', () => {
  it('reconhece o padrão e cada campo alterado', () => {
    expect(filtroEhPadrao(FILTRO_PADRAO_DAS_DECISOES)).toBe(true);
    expect(
      filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, sugestao: SugestaoNaApuracaoCodigo.DEFERIR }),
    ).toBe(false);
    expect(filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, situacaoDoParecer: null })).toBe(false);
    expect(
      filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, numeroDaInscricao: '123-ficticio' }),
    ).toBe(false);
  });
});
