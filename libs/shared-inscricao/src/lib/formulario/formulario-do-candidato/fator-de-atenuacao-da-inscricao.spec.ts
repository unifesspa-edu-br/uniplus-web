import { TestBed } from '@angular/core/testing';

import { FatorDeAtenuacaoDaInscricaoComponent } from './fator-de-atenuacao-da-inscricao';

describe('FatorDeAtenuacaoDaInscricaoComponent', () => {
  it('permite quebrar o texto do botão e leva à seção do fator', () => {
    const fixture = TestBed.createComponent(FatorDeAtenuacaoDaInscricaoComponent);
    fixture.componentRef.setInput('idBase', 'fator');
    fixture.componentRef.setInput('resumo', {
      linhas: [],
      secao: { chave: 'FATOR', titulo: 'Fator de Atenuação das Desigualdades de Acesso' },
    });
    const secoes: string[] = [];
    fixture.componentInstance.irASecao.subscribe((secao) => secoes.push(secao));
    fixture.detectChanges();
    const botao = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;
    expect(botao.classList).toContain('btn--quebrar-linha');
    botao.click();
    expect(secoes).toEqual(['FATOR']);
  });
});
