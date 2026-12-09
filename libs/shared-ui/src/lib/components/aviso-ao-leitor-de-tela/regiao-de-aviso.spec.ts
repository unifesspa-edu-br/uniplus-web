import { TestBed } from '@angular/core/testing';

import { proximoAviso } from './aviso-ao-leitor-de-tela';
import { RegiaoDeAvisoComponent } from './regiao-de-aviso';

describe('região de aviso', () => {
  it('mantém o nó sem mutação para a mesma referência e troca para outra ocorrência', () => {
    const fixture = TestBed.createComponent(RegiaoDeAvisoComponent);
    const aviso = proximoAviso('Aviso');
    fixture.componentRef.setInput('aviso', aviso);
    fixture.detectChanges();
    const regiao = fixture.nativeElement as HTMLElement;
    const primeiro = regiao.querySelector('p');
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, characterData: true, subtree: true });

    fixture.componentRef.setInput('aviso', aviso);
    fixture.detectChanges();
    expect(escritas.takeRecords()).toHaveLength(0);
    expect(regiao.querySelector('p')).toBe(primeiro);

    fixture.componentRef.setInput('aviso', proximoAviso('Aviso', aviso));
    fixture.detectChanges();
    expect(regiao.querySelector('p')).not.toBe(primeiro);
    expect(regiao.textContent).toBe('Aviso');
    const registros = escritas.takeRecords();
    expect(registros).toHaveLength(1);
    expect(registros[0].addedNodes[0].textContent).toBe('Aviso');
    escritas.disconnect();
  });

  it('escreve de novo quando chega outra referência com o mesmo texto', () => {
    const fixture = TestBed.createComponent(RegiaoDeAvisoComponent);
    fixture.componentRef.setInput('aviso', { texto: 'Aviso', ocorrencia: 1 });
    fixture.detectChanges();
    const regiao = fixture.nativeElement as HTMLElement;
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, characterData: true, subtree: true });

    const anterior = regiao.querySelector('p');
    fixture.componentRef.setInput('aviso', { texto: 'Aviso', ocorrencia: 1 });
    fixture.detectChanges();

    const registros = escritas.takeRecords();
    expect(registros).toHaveLength(1);
    const novo = regiao.querySelector('p');
    expect(novo).not.toBeNull();
    expect(novo).not.toBe(anterior);
    expect(novo?.textContent).toBe('Aviso');
    expect([...registros[0].addedNodes]).toEqual([novo]);
    expect([...registros[0].removedNodes]).toEqual([anterior]);
    escritas.disconnect();
  });

  it('esvazia a região quando o texto some e não escreve nada se ela já está vazia', () => {
    const fixture = TestBed.createComponent(RegiaoDeAvisoComponent);
    fixture.componentRef.setInput('aviso', proximoAviso('Aviso'));
    fixture.detectChanges();
    const regiao = fixture.nativeElement as HTMLElement;
    const escritas = new MutationObserver(() => undefined);
    escritas.observe(regiao, { childList: true, characterData: true, subtree: true });

    fixture.componentRef.setInput('aviso', proximoAviso('', proximoAviso('Aviso')));
    fixture.detectChanges();
    expect(regiao.querySelector('p')).toBeNull();
    expect(escritas.takeRecords()).toHaveLength(1);

    fixture.componentRef.setInput('aviso', proximoAviso(''));
    fixture.detectChanges();
    expect(escritas.takeRecords()).toHaveLength(0);
    escritas.disconnect();
  });

  it('não apresenta parágrafo para texto vazio', () => {
    const fixture = TestBed.createComponent(RegiaoDeAvisoComponent);
    fixture.componentRef.setInput('aviso', proximoAviso(''));
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('p')).toBeNull();
  });
});
