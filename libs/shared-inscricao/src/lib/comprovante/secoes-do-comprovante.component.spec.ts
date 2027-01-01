import { TestBed } from '@angular/core/testing';
import { SecoesDoComprovanteComponent } from './secoes-do-comprovante.component';

describe('SecoesDoComprovanteComponent', () => {
  it('apresenta respostas ausentes e preserva as linhas quando solicitado', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('seVazio', 'Sem resposta');
    fixture.componentRef.setInput('preservarLinhas', true);
    fixture.componentRef.setInput('secoes', [
      {
        codigo: 'RECURSO',
        titulo: 'Recurso',
        grupos: [],
        itens: [
          {
            rotulo: 'Motivo',
            tipo: { codigo: 'TEXTO', rotulo: 'Texto' },
            componente: { codigo: 'PADRAO', rotulo: 'Padrão' },
            valor: 'Primeiro parágrafo\n\nSegundo parágrafo',
          },
          {
            rotulo: 'Complemento',
            tipo: { codigo: 'TEXTO', rotulo: 'Texto' },
            componente: { codigo: 'PADRAO', rotulo: 'Padrão' },
            valor: null,
          },
        ],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Primeiro parágrafo\n\nSegundo parágrafo');
    expect(tela.textContent).toContain('Sem resposta');
    expect(tela.querySelector<HTMLElement>('insc-resposta-exibida')?.style.whiteSpace).toBe(
      'pre-wrap',
    );
  });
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
            ordem: 0,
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
