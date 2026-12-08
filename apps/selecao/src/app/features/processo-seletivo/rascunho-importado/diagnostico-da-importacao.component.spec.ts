import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DiagnosticoDaImportacaoComponent } from './diagnostico-da-importacao.component';

const diagnosticos = [
  { field: '/um', code: 'UM', message: 'Primeira pendência' },
  { field: '/dois', code: 'DOIS', message: 'Segunda pendência' },
];

function montar(estado: unknown, id = 'rascunho') {
  TestBed.configureTestingModule({
    providers: [{ provide: Location, useValue: { getState: () => estado } }],
  });
  const fixture = TestBed.createComponent(DiagnosticoDaImportacaoComponent);
  fixture.componentRef.setInput('rascunhoId', id);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('diagnóstico da importação', () => {
  it('mostra todos os itens do rascunho correspondente', () => {
    const tela = montar({ importacao: { rascunhoId: 'rascunho', diagnosticos } });
    expect(tela.querySelectorAll('li')).toHaveLength(2);
    expect(tela.textContent).toContain('Primeira pendência');
    expect(tela.textContent).toContain('Segunda pendência');
    expect(tela.textContent).toContain(
      'Pendências para a publicação apontadas no momento da importação.',
    );
  });

  it('não mostra dados de outro rascunho', () => {
    expect(montar({ importacao: { rascunhoId: 'outro', diagnosticos } }).textContent?.trim()).toBe(
      '',
    );
  });

  it.each([undefined, { importacao: { rascunhoId: 'rascunho' } }])(
    'não mostra dados sem estado válido',
    (estado) => {
      expect(montar(estado).textContent?.trim()).toBe('');
    },
  );

  it('mostra a frase própria quando não há pendências', () => {
    expect(
      montar({ importacao: { rascunhoId: 'rascunho', diagnosticos: [] } }).textContent,
    ).toContain('No momento da importação, o diagnóstico não apontou pendências.');
  });
});
