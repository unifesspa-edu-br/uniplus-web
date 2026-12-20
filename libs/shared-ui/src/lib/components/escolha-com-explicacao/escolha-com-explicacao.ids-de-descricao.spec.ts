import { type ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EscolhaComExplicacaoComponent } from './escolha-com-explicacao';
import { aplicar, montar, RECUSA } from './escolha-com-explicacao.testing';

describe('descrição da escolha', () => {
  let fixture: ComponentFixture<EscolhaComExplicacaoComponent>;
  beforeEach(() => {
    fixture = montar();
  });
  afterEach(() => fixture.nativeElement.remove());

  it('acompanha a instrução e a explicação de cada opção', () => {
    aplicar(fixture, { opcoes: [{ codigo: 'A', rotulo: 'Opção A' }] });
    const campo = (fixture.nativeElement as HTMLElement).querySelector('#grupo-opcao-A');
    expect(campo).not.toBeNull();
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
    aplicar(fixture, { instrucao: 'Escolha.', opcoes: [{ codigo: 'A', rotulo: 'Opção A' }] });
    expect(campo?.getAttribute('aria-describedby')).toBe('grupo-instrucao');
    aplicar(fixture, { opcoes: [{ codigo: 'A', rotulo: 'Opção A', descricao: 'Explicação.' }] });
    expect(campo?.getAttribute('aria-describedby')).toBe('grupo-instrucao grupo-explicacao-A');
    aplicar(fixture, { instrucao: '' });
    expect(campo?.getAttribute('aria-describedby')).toBe('grupo-explicacao-A');
  });

  it('descreve o grupo e a situação pela falta e pelas recusas na ordem de exibição', () => {
    aplicar(fixture, { opcoes: [] });
    const host = fixture.nativeElement as HTMLElement;
    const grupo = host.querySelector('fieldset');
    const situacao = host.querySelector('#grupo-situacao');
    expect(grupo).not.toBeNull();
    expect(situacao).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
    expect(situacao?.getAttribute('aria-describedby')).toBeNull();
    aplicar(fixture, {
      falta: 'Escolha.',
      recusas: [RECUSA],
      recusasAConferir: [{ ...RECUSA, codigo: 'outra' }],
      notaDasRecusasAConferir: 'Confira.',
    });
    const ids = `grupo-falta grupo-recusa-${RECUSA.codigo} grupo-a-conferir-outra grupo-nota-das-recusas-a-conferir`;
    expect(grupo?.getAttribute('aria-describedby')).toBe(ids);
    expect(situacao?.getAttribute('aria-describedby')).toBe(ids);
    aplicar(fixture, { falta: null, recusas: [], recusasAConferir: [] });
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
    expect(situacao?.getAttribute('aria-describedby')).toBeNull();
  });
  it('coloca a descrição externa antes da falta e das recusas', () => {
    fixture.componentRef.setInput('descritoPor', 'motivo');
    aplicar(fixture, { falta: 'Escolha.', recusas: [RECUSA] });
    const grupo = (fixture.nativeElement as HTMLElement).querySelector('fieldset');
    expect(grupo?.getAttribute('aria-describedby')).toBe(
      `motivo grupo-falta grupo-recusa-${RECUSA.codigo}`,
    );
  });
});
