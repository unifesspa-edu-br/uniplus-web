import { TestBed } from '@angular/core/testing';
import { ConfiguracaoDosDadosComponent } from './configuracao-dos-dados.component';

describe('configuração dos dados', () => {
  it('mostra opções e limites sem controles de edição e permite acessar a fórmula', () => {
    const fixture = TestBed.createComponent(ConfiguracaoDosDadosComponent);
    fixture.componentRef.setInput('dados', [
      {
        dadoCodigo: 'EDICOES_DO_ENEM',
        opcoes: [{ codigo: '2025', rotulo: 'Edição 2025' }],
        quantidadeMinimaDeEscolhas: 0,
        quantidadeMaximaDeEscolhas: null,
      },
    ]);
    const navegar = vi.fn();
    fixture.componentInstance.irParaFormula.subscribe(navegar);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Edição 2025');
    expect(tela.textContent).toContain('Mínimo de escolhas: 0');
    expect(tela.textContent).toContain('Máximo de escolhas: sem limite');
    expect(tela.querySelector('input, select, textarea')).toBeNull();
    tela.querySelector('button')?.click();
    expect(navegar).toHaveBeenCalledOnce();
  });
});
