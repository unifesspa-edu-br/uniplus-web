import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { expect, it } from 'vitest';
import { ModalidadesDaConvocacaoComponent } from './modalidades-da-convocacao.component';
import { ItensDeConferenciaComponent } from './itens-de-conferencia.component';

const listar = () =>
  of({
    ok: true,
    data: [{ codigo: 'A', nome: 'Ampla concorrência' }],
    status: 200,
    headers: new HttpHeaders(),
  });

it('mostra o nome da modalidade conhecida e aviso para a desconhecida', () => {
  TestBed.configureTestingModule({
    providers: [{ provide: ModalidadesApi, useValue: { listar } }],
  });
  const tela = TestBed.createComponent(ModalidadesDaConvocacaoComponent);
  tela.componentRef.setInput('idBase', 'modalidades');
  tela.componentRef.setInput('valor', ['A', 'DESCONHECIDA']);
  tela.detectChanges();
  const texto = (tela.nativeElement as HTMLElement).textContent ?? '';
  expect(texto).toContain('A — Ampla concorrência');
  expect(texto).toContain('Nome não disponível; confira o catálogo');
  expect(texto).not.toContain('DESCONHECIDA');
});

const documento = { formato: 'uniplus.selecao.configuracao', versaoFormato: 1 };
const banca = {
  chave: 'banca',
  tipoBancaCodigo: 'TIPO',
  itensDeConferencia: [{ chave: 'item', texto: 'Documento' }],
};

function montarItens() {
  TestBed.configureTestingModule({
    providers: [{ provide: ModalidadesApi, useValue: { listar } }],
  });
  const tela = TestBed.createComponent(ItensDeConferenciaComponent);
  tela.componentRef.setInput('idBase', 'itens');
  tela.componentRef.setInput('documento', documento);
  tela.componentRef.setInput('banca', banca);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

it('identifica a ação e a posição dos itens nos botões', () => {
  const rotulos = Array.from(montarItens().querySelectorAll('ol button')).map((botao) =>
    botao.getAttribute('aria-label'),
  );
  expect(rotulos).toEqual([
    'Subir o item 1: Documento',
    'Descer o item 1: Documento',
    'Retirar o item 1: Documento',
  ]);
});
