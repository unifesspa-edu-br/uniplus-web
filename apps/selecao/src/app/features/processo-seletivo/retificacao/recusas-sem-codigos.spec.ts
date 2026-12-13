import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RecusaDoCampoComponent } from '@uniplus/shared-ui/components';
import { expect, it } from 'vitest';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { RecusasDaPublicacaoComponent } from '../wizard/passos/revisao/secoes/recusas-da-publicacao.component';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from './resumo-da-publicacao.component';

const problema = {
  type: 'about:blank',
  status: 422,
  traceId: '',
  code: 'uniplus.selecao.falha',
  title: 'Confira a alteração',
  detail: 'Revise as datas informadas.',
  errors: [
    {
      field: '/cronograma/etapas/0/chaveCrua',
      code: 'uniplus.selecao.recusa',
      message: 'Data inválida.',
    },
  ],
};
const recusa = {
  campo: problema.errors[0].field,
  codigo: problema.errors[0].code,
  mensagem: 'Data inválida.',
  pagina: null,
  identificadores: [],
  ordem: 0,
  resposta: 1,
  origem: 'publicacao',
  aConferir: false,
};

function conferirTexto(elemento: HTMLElement, mensagens: string[]): void {
  const texto = elemento.textContent ?? '';
  for (const mensagem of mensagens) expect(texto).toContain(mensagem);
  for (const proibido of ['uniplus.', '/cronograma', '/etapas', 'chaveCrua'])
    expect(texto).not.toContain(proibido);
  for (const atributo of elemento.querySelectorAll('[title], [aria-label]')) {
    const valor = `${atributo.getAttribute('title')} ${atributo.getAttribute('aria-label')}`;
    for (const proibido of ['uniplus.', '/cronograma', '/etapas', 'chaveCrua'])
      expect(valor).not.toContain(proibido);
  }
}

it('apresenta a recusa junto ao campo sem código', () => {
  const tela = TestBed.createComponent(RecusaDoCampoComponent);
  tela.componentRef.setInput('recusas', [recusa]);
  tela.detectChanges();
  conferirTexto(tela.nativeElement, ['Data inválida.']);
});

it('apresenta título, detalhe e causa sem endereços técnicos', () => {
  const tela = TestBed.createComponent(FalhaDaApiComponent);
  tela.componentRef.setInput('problema', problema);
  tela.detectChanges();
  conferirTexto(tela.nativeElement, [
    'Confira a alteração',
    'Revise as datas informadas.',
    'Data inválida.',
  ]);
});

it('apresenta a lista de recusas sem endereço ou código', () => {
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      {
        provide: RecusasDaPublicacao,
        useValue: { recusas: signal([recusa]), rascunhoAlterado: signal(false) },
      },
    ],
  });
  const tela = TestBed.createComponent(RecusasDaPublicacaoComponent);
  tela.componentRef.setInput('comAtalhoParaOPasso', false);
  tela.detectChanges();
  conferirTexto(tela.nativeElement, ['Data inválida.']);
});

it('apresenta o resumo da publicação sem dados técnicos', () => {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: PublicacaoDaRetificacao,
        useValue: { nomeDoCampo: () => null, recusasDasExigencias: () => [] },
      },
    ],
  });
  const tela = TestBed.createComponent(ResumoDaPublicacaoComponent);
  tela.componentRef.setInput('problema', problema);
  tela.detectChanges();
  conferirTexto(tela.nativeElement, [
    'Confira a alteração',
    'Revise as datas informadas.',
    'Data inválida.',
  ]);
});

it('usa uma mensagem geral quando a recusa não tem texto', () => {
  const tela = TestBed.createComponent(RecusaDoCampoComponent);
  tela.componentRef.setInput('recusas', [{ ...recusa, mensagem: '' }]);
  tela.detectChanges();
  conferirTexto(tela.nativeElement, [
    'Não foi possível aceitar esta alteração. Confira os dados e tente de novo.',
  ]);
});
