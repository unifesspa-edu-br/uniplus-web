import { TestBed } from '@angular/core/testing';
import type { AvisosSobreAsBancas } from '@uniplus/shared-data/ingresso';
import { describe, expect, it } from 'vitest';

import { AvisoDasBancasComponent } from './aviso-das-bancas.component';

const ETAPA = '01960000-0000-7000-0000-0000000000e1';

const AVISOS: AvisosSobreAsBancas = {
  analisesSemBancaPrevista: [{ etapaId: null, rotulo: 'Análise documental' }],
  analisesSemBancaPronta: [{ etapaId: ETAPA, rotulo: 'Heteroidentificação' }],
};

function mostrar(
  avisos: AvisosSobreAsBancas | null | undefined,
  etapas = new Map<string, string>(),
) {
  const fixture = TestBed.createComponent(AvisoDasBancasComponent);
  fixture.componentRef.setInput('avisos', avisos);
  fixture.componentRef.setInput('nomesDasEtapas', etapas);
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  const itens = () => Array.from(host.querySelectorAll('li'), (item) => item.textContent?.trim());
  return { host, itens };
}

describe('o aviso das análises sem banca', () => {
  it('separa a análise sem banca prevista da sem banca pronta e diz a etapa', () => {
    const { host, itens } = mostrar(AVISOS, new Map([[ETAPA, 'Entrevista']]));

    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Há análises sem banca');
    expect(host.textContent).toContain('Sem banca prevista no edital');
    expect(host.textContent).toContain('Sem banca confirmada e completa');
    expect(itens()).toEqual(['Análise documental', 'Heteroidentificação, na etapa Entrevista']);
  });

  it('diz só o tipo da análise quando a etapa não tem nome conhecido', () => {
    const { itens } = mostrar(AVISOS);

    expect(itens()).toContain('Heteroidentificação');
  });

  it.each([
    ['sem o campo', undefined],
    ['com o campo nulo', null],
    ['com as listas vazias', { analisesSemBancaPrevista: [], analisesSemBancaPronta: [] }],
  ])('%s, não mostra nada nem diz que as bancas estão prontas', (_caso, avisos) => {
    const { host } = mostrar(avisos);

    expect(host.textContent?.trim()).toBe('');
  });
});
