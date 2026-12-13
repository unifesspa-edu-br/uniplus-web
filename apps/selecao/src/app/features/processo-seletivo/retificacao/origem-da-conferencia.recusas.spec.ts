import { TestBed } from '@angular/core/testing';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { OrigemDaConferenciaComponent } from './origem-da-conferencia.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const enviada = { etapas: [{ chave: 'primeira' }, { chave: 'segunda' }] };
const atual = { etapas: [...enviada.etapas].reverse() } as unknown as DocumentoDaConfiguracao;

function recusas() {
  return recusasDoProblema({
    code: 'falha',
    title: 'Falha',
    status: 422,
    type: 'about:blank',
    traceId: '',
    errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
      field: '/etapas/0/faseProdutoraChave',
      code: 'etapa_processo.produtoras_de_dados_simultaneas',
      message,
    })),
  }).deCampo;
}

function configurar(): void {
  TestBed.configureTestingModule({
    imports: [OrigemDaConferenciaComponent],
    providers: [RetificacaoEmEdicao],
  });
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento: atual,
  });
}

describe('Recusas da origem da conferência', () => {
  it('mantém as três recusas na etapa enviada após a reordenação', () => {
    configurar();
    const tela = TestBed.createComponent(OrigemDaConferenciaComponent);
    tela.componentRef.setInput('parte', { parte: 'etapa', chave: 'primeira', posicao: 1 });
    tela.componentRef.setInput('documentoEnviado', enviada);
    tela.componentRef.setInput('recusas', recusas());
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('#origem-conferencia-1-recusas')?.textContent).toMatch(
      /Primeira[\s\S]*Segunda[\s\S]*Terceira/,
    );
  });
});
