import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { describe, expect, it } from 'vitest';
import { QuadroDeRemanejamentoComponent } from './quadro-de-remanejamento.component';

describe('Recusas do quadro', () => {
  it('mostra a recusa geral e a recusa junto à linha indicada', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AppConfigService, useValue: { config: () => ({}) } }],
    });
    const fixture = TestBed.createComponent(QuadroDeRemanejamentoComponent);
    fixture.componentRef.setInput('linhas', [
      { modalidadeCodigo: 'A', destinos: [] },
      { modalidadeCodigo: 'B', destinos: [] },
    ]);
    fixture.componentRef.setInput('recusas', [
      { mensagem: 'Quadro recusado', codigo: 'Q', pagina: null },
    ]);
    fixture.componentRef.setInput('recusasPorLinha', {
      1: [{ mensagem: 'Linha recusada', codigo: 'L', pagina: 'https://example.org/erro' }],
    });
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const linhas = tela.querySelectorAll('tbody tr');
    expect(tela.textContent).toContain('Quadro recusado');
    expect(linhas[0].textContent).not.toContain('Linha recusada');
    expect(linhas[1].textContent).toContain('Linha recusada');
    expect(linhas[1].textContent).toContain('L');
    expect(linhas[1].querySelector('a')?.textContent).toContain('Entenda a recusa');
  });
});
