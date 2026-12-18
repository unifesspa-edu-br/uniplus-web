import { describe, expect, it } from 'vitest';

import { ID_AVALIACAO, ID_INSCRICAO, ROTA_FASES } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

const DIOGO = '0196b3c2-8a10-7c3e-b5d2-6f1e4a9c2d71';
const BETINA = '0196b3c2-8a10-7c3e-b5d2-6f1e4a9c2d72';

describe('CronogramaPassoComponent: assinantes da fase na gravação', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function gravarComODataDoFimMudada(): readonly Record<string, unknown>[] {
    tela.expansao.abrirFases([0]);
    tela.detectar();
    const fim = tela.nativo.querySelector<HTMLInputElement>('#cr-fim-0') as HTMLInputElement;
    fim.value = '2027-02-10T18:00';
    fim.dispatchEvent(new Event('input'));
    tela.detectar();
    tela.store.processoSeletivoId.set('01960000-0000-7000-0000-0000000007aa');
    void tela.componente.persistir();
    return tela.controller.expectOne(ROTA_FASES).request.body as Record<string, unknown>[];
  }

  it('mudar só a data de uma fase reenvia os assinantes de cada fase, na ordem lida', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    tela.comUmaEtapa();
    const fases = tela.store.draft().cronograma.fases.map((fase, indice) => ({
      ...fase,
      assinantes: indice === 0 ? [BETINA, DIOGO] : [DIOGO],
    }));
    tela.store.patchObjectSection('cronograma', { fases });
    tela.detectar();

    const [primeira, segunda] = gravarComODataDoFimMudada();

    expect(primeira).toHaveProperty('assinantes', [BETINA, DIOGO]);
    expect(segunda).toHaveProperty('assinantes', [DIOGO]);
  });

  it('fase sem assinantes é enviada sem o campo', () => {
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    tela.comUmaEtapa();

    const [primeira, segunda] = gravarComODataDoFimMudada();

    expect(primeira).not.toHaveProperty('assinantes');
    expect(segunda).not.toHaveProperty('assinantes');
  });
});
