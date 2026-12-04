import { SituacaoDoCertameCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CenarioDaVitrine, encerrado, sisu } from './processos.testing';

const emBreve = {
  ...sisu,
  nome: 'Processo Seletivo de Teste',
  inscricoesDe: '2026-10-20T11:00:00Z',
  situacao: { codigo: SituacaoDoCertameCodigo.EM_BREVE, rotulo: 'Em breve' },
};

describe('Destaque da vitrine', () => {
  let cenario: CenarioDaVitrine;
  beforeEach(() => {
    cenario = new CenarioDaVitrine();
  });
  afterEach(() => cenario.encerrar());

  it('prioriza inscrições abertas mesmo depois de um processo em breve', async () => {
    await cenario.responderLista([emBreve, sisu]);
    expect(cenario.vitrine().destaque()).toEqual(sisu);
    expect(cenario.host().querySelector('.portal-hero a[href^="/inscricao/"]')).toBeTruthy();
  });

  it('destaca o primeiro processo em breve com data e sem inscrição', async () => {
    await cenario.responderLista([encerrado, emBreve, { ...emBreve, nome: 'Outro teste' }]);
    expect(cenario.vitrine().destaque()).toEqual(emBreve);
    const destaque = cenario.host().querySelector('.portal-hero');
    expect(destaque?.textContent).toContain('Em breve');
    expect(destaque?.textContent).toContain('Abre em 20 out 2026');
    expect(destaque?.querySelector('a[href^="/inscricao/"]')).toBeNull();
    expect(destaque?.querySelector('a[href="#certames-lista"]')).toBeTruthy();
  });

  it('mostra a hora quando a abertura é hoje', async () => {
    await cenario.responderLista([{ ...emBreve, inscricoesDe: '2026-10-17T19:11:00Z' }]);
    expect(cenario.host().querySelector('.portal-hero')?.textContent).toContain(
      'Abre hoje às 16:11',
    );
  });

  it('não destaca processos encerrados', async () => {
    await cenario.responderLista([encerrado]);
    expect(cenario.vitrine().destaque()).toBeNull();
  });

  it('não destaca com filtro ativo', async () => {
    await cenario.responderLista([emBreve]);
    cenario.vitrine().situacaoSelecionada.set(SituacaoDoCertameCodigo.EM_BREVE);
    expect(cenario.vitrine().destaque()).toBeNull();
  });
});
