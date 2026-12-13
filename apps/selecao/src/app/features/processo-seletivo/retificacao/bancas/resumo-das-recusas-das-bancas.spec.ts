import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from '../resumo-da-publicacao.component';

describe('resumo das recusas de bancas retiradas', () => {
  it('mostra a mensagem e o caminho para a seção de bancas', () => {
    TestBed.configureTestingModule({
      imports: [ResumoDaPublicacaoComponent],
      providers: [
        {
          provide: PublicacaoDaRetificacao,
          useValue: {
            recusasDasExigencias: () => [],
            nomeDoCampo: () => null,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ResumoDaPublicacaoComponent);
    fixture.componentRef.setInput('problema', {
      code: 'uniplus.selecao.recusa',
      type: 'about:blank',
      traceId: '',
      title: 'Confira',
      status: 422,
    });
    fixture.componentRef.setInput('recusasDasBancasRetiradas', [
      {
        campo: '/etapas/0/bancas/0',
        codigo: 'banca.integrantes_invalidos',
        mensagem: 'Confira os integrantes',
        pagina: null,
        ordem: 0,
        resposta: 0,
        origem: 'publicacao',
        aConferir: false,
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Confira os integrantes');
    expect(tela.querySelector('a[href="#retificacao-bancas-titulo"]')?.textContent).toContain(
      'Conferir bancas e recurso',
    );
  });
});
