import { TestBed } from '@angular/core/testing';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { PreAnaliseDosFormulariosComponent } from './pre-analise-dos-formularios.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const enviada = { formularios: [{ codigo: 'primeiro' }, { codigo: 'segundo' }] };
const atual = {
  formularios: [...enviada.formularios].reverse(),
} as unknown as DocumentoDaConfiguracao;

function recusas() {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/formularios/0/etapaProdutoraChave',
      code: 'formulario.invalido',
      message,
    })),
  }).deCampo;
}

function configurar(): void {
  TestBed.configureTestingModule({
    imports: [PreAnaliseDosFormulariosComponent],
    providers: [RetificacaoEmEdicao],
  });
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento: atual,
  });
}

function montarTela(): HTMLElement {
  configurar();
  const tela = TestBed.createComponent(PreAnaliseDosFormulariosComponent);
  tela.componentRef.setInput('documentoEnviado', enviada);
  tela.componentRef.setInput('recusas', recusas());
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('Recusas da etapa produtora do formulário', () => {
  it('mantém três recusas no formulário enviado após reordenação', () => {
    const elemento = montarTela();
    expect(elemento.querySelector('#formulario-pre-analise-recusa-1')?.textContent).toMatch(
      /Primeira[\s\S]*Segunda[\s\S]*Terceira/,
    );
    expect(elemento.querySelector('#formulario-pre-analise-recusa-0')?.textContent).not.toContain(
      'Primeira',
    );
  });
});
