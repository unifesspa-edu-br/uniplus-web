import { TestBed } from '@angular/core/testing';
import { SecoesDoComprovanteComponent } from './secoes-do-comprovante.component';

describe('SecoesDoComprovanteComponent', () => {
  it('mostra seções e grupos na hierarquia do comprovante', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('secoes', [
      {
        codigo: 'DADOS',
        titulo: null,
        itens: [],
        grupos: [
          {
            codigo: 'GRUPO',
            rotulo: 'Grupo',
            ocorrencias: [{ id: '1', titulo: 'Pessoa 1', itens: [] }],
          },
        ],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Outras informações');
    expect(tela.querySelector('h4')?.textContent).toContain('Grupo');
    expect(tela.querySelector('h5')?.textContent).toContain('Pessoa 1');
  });
});
