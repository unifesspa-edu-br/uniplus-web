import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { describe, expect, it } from 'vitest';
import { LayoutComponent } from './layout';

function itensDoMenu(concedidas: readonly string[]): string[] {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: PermissoesService,
        useValue: {
          temAlguma: (...codigos: string[]) =>
            codigos.some((codigo) => concedidas.includes(codigo)),
        },
      },
    ],
  });
  TestBed.overrideComponent(LayoutComponent, { set: { imports: [], template: '' } });
  const componente = TestBed.createComponent(LayoutComponent).componentInstance;
  return componente['navGroups']().flatMap((grupo) => grupo.items.map((item) => item.label));
}

describe('LayoutComponent do Ingresso', () => {
  it('mostra Chamadas a quem pode consultá-las', () => {
    expect(itensDoMenu(['ingresso:chamadas:consultar'])).toEqual([
      'Dashboard',
      'Chamadas',
      'Matrículas',
    ]);
  });

  it('esconde Chamadas de quem não pode', () => {
    expect(itensDoMenu(['selecao:processos:acompanhar'])).toEqual(['Dashboard', 'Matrículas']);
  });

  it.each([
    PERMISSAO.selecao.manifestacoesDeInteresseConsultar,
    PERMISSAO.selecao.manifestacoesDeInteresseDefinirPrazo,
  ])('oferece a manifestação de interesse a quem tem %s', (permissao) => {
    expect(itensDoMenu([permissao])).toEqual([
      'Dashboard',
      'Manifestação de interesse',
      'Matrículas',
    ]);
  });
});
