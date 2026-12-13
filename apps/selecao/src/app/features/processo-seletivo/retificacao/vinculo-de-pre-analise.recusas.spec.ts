import { TestBed } from '@angular/core/testing';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { VinculoDePreAnaliseComponent } from './vinculo-de-pre-analise.component';

function montarTela() {
  configurar();
  const tela = TestBed.createComponent(VinculoDePreAnaliseComponent);
  tela.componentRef.setInput('parte', { parte: 'etapa', chave: 'analise', posicao: 0 });
  tela.componentRef.setInput('recusas', criarRecusas());
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

function configurar(): void {
  TestBed.configureTestingModule({
    imports: [VinculoDePreAnaliseComponent],
    providers: [RetificacaoEmEdicao],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const documento = {
    etapas: [{ chave: 'analise', faseChave: 'fase' }],
  } as unknown as DocumentoDaConfiguracao;
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
}

function criarRecusas() {
  const errors = ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
    field: '/etapas/0/etapaDePreAnaliseChave',
    code: 'processo_seletivo.vinculo_de_pre_analise_incoerente',
    message,
  }));
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors,
  }).deCampo;
}

describe('Recusas do vínculo de pré-análise', () => {
  it('apresenta as recusas junto da escolha na ordem recebida', () => {
    const elemento = montarTela();
    const descricao = elemento.querySelector('select')?.getAttribute('aria-describedby');
    const texto = descricao && elemento.querySelector(`[id="${descricao}"]`)?.textContent;
    expect(texto).toMatch(/Primeira[\s\S]*Segunda[\s\S]*Terceira/);
  });
});
