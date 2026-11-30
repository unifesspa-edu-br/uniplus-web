import { describe, expect, it } from 'vitest';

import { recusaDaEtapaDeNotaDoEnem } from './recusas-do-servidor-da-etapa';

describe('recusas do servidor à etapa de nota do ENEM', () => {
  it('recusas da etapa de nota do ENEM têm texto próprio ou usam mensagem sem tratamento próprio', () => {
    expect(
      recusaDaEtapaDeNotaDoEnem(
        'uniplus.selecao.processo_seletivo.etapa_nota_enem_nao_compoe_nota',
      ),
    ).toContain('compõe a média');
    expect(
      recusaDaEtapaDeNotaDoEnem(
        'uniplus.selecao.processo_seletivo.etapa_nota_enem_com_produto_ou_recurso_em_ato',
      ),
    ).toContain('recurso da fase que a divulga');
    expect(
      recusaDaEtapaDeNotaDoEnem(
        'uniplus.selecao.processo_seletivo.etapa_nota_enem_sem_classificacao_enem',
      ),
    ).toBeNull();
  });

  it('a recusa por banca na etapa de nota do ENEM não tem texto próprio: vale o da API', () => {
    expect(
      recusaDaEtapaDeNotaDoEnem('uniplus.selecao.processo_seletivo.etapa_nota_enem_com_banca'),
    ).toBeNull();
  });
});
