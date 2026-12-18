import { describe, expect, it } from 'vitest';
import {
  FILTRO_PADRAO_DAS_DECISOES,
  filtroEhPadrao,
  OPCOES_DE_SUGESTAO,
  OPCOES_DE_SITUACAO_DO_PARECER,
} from './filtro-das-decisoes';

describe('filtro das decisões', () => {
  it('reconhece o padrão e cada campo alterado', () => {
    expect(filtroEhPadrao(FILTRO_PADRAO_DAS_DECISOES)).toBe(true);
    expect(filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, sugestao: 'deferir' })).toBe(false);
    expect(filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, situacaoDoParecer: 'todas' })).toBe(
      false,
    );
    expect(
      filtroEhPadrao({ ...FILTRO_PADRAO_DAS_DECISOES, numeroDaInscricao: '123-ficticio' }),
    ).toBe(false);
  });
  it('apresenta as opções previstas', () => {
    expect(OPCOES_DE_SUGESTAO.map((o) => o.label)).toEqual([
      'Todas',
      'Sugere deferir',
      'Não sugere deferir',
      'Sem sugestão (apuração não concluída)',
    ]);
    expect(OPCOES_DE_SITUACAO_DO_PARECER.map((o) => o.label)).toEqual([
      'Todas',
      'Sem parecer',
      'Com parecer',
    ]);
  });
});
