import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { ResumoDaPublicacaoComponent } from '../resumo-da-publicacao.component';
import { recusasDosItensRetirados } from './recusas-dos-itens-de-conferencia';

const recusa = {
  campo: '/etapas/0/bancas/0/itensDeConferencia/0/condicoes/0',
  codigo: 'uniplus.selecao.processo_seletivo.dado_conhecido_em_fase_posterior',
  mensagem: 'Confira a condição do item.',
  pagina: null,
  ordem: 0,
  resposta: 0,
  origem: 'publicacao' as const,
  aConferir: false,
};

const publicacao = {
  recusasDasExigencias: () => [],
  nomeDoCampo: () => null,
  recusasDosItens: () => new Map([[JSON.stringify(['banca', 'item']), [recusa]]]),
};
const problema = {
  code: 'uniplus.selecao.recusa',
  type: 'about:blank',
  traceId: '',
  title: 'Confira',
  status: 422,
};

const documento = {
  etapas: [
    {
      chave: 'etapa',
      bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', itensDeConferencia: [] }],
    },
  ],
};

function prepararResumo() {
  TestBed.configureTestingModule({
    imports: [ResumoDaPublicacaoComponent],
    providers: [{ provide: PublicacaoDaRetificacao, useValue: publicacao }],
  });
  const tela = TestBed.createComponent(ResumoDaPublicacaoComponent);
  tela.componentRef.setInput('problema', problema);
  tela.componentRef.setInput(
    'recusasDasBancasRetiradas',
    recusasDosItensRetirados(publicacao.recusasDosItens(), documento),
  );
  return tela;
}

describe('resumo de item retirado', () => {
  it('mostra a recusa e leva o foco ao cabeçalho da banca', () => {
    const grupo = document.createElement('div');
    grupo.setAttribute('role', 'group');
    grupo.innerHTML = '<h6 id="banca-titulo">Banca</h6><div data-chave-da-banca="banca"></div>';
    document.body.append(grupo);
    const tela = prepararResumo();
    tela.detectChanges();
    const link = tela.nativeElement.querySelector('a[href="#banca-titulo"]') as HTMLAnchorElement;
    expect(tela.nativeElement.textContent).toContain(recusa.mensagem);
    link.click();
    expect(document.activeElement).toBe(grupo.querySelector('h6'));
    grupo.remove();
  });
});
