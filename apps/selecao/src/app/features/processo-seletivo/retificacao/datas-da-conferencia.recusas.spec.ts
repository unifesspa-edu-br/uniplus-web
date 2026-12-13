import { TestBed } from '@angular/core/testing';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { CaraterDaEtapa, type DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const enviada = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  etapas: [
    { chave: 'primeira', carater: CaraterDaEtapa.CONFERENCIA },
    { chave: 'segunda', carater: CaraterDaEtapa.CONFERENCIA },
  ],
} as DocumentoDaConfiguracao;

describe('recusas da etapa de conferência', () => {
  it.each(['etapa_processo.conferencia_com_datas', 'etapa_processo.conferencia_com_decisao'])(
    'mostra três recusas de %s na etapa enviada depois da reordenação',
    (codigo) => {
      TestBed.configureTestingModule({
        imports: [DatasDaRetificacaoComponent],
        providers: [RetificacaoEmEdicao],
      });
      const documento = { ...enviada, etapas: [...(enviada.etapas ?? [])].reverse() };
      TestBed.inject(RetificacaoEmEdicao).abrir({
        id: 'processo',
        versao: 1,
        etag: 'versao',
        documento,
      });
      const tela = TestBed.createComponent(DatasDaRetificacaoComponent);
      const recusas = recusasDoProblema({
        code: 'falha',
        title: 'Falha',
        status: 422,
        type: 'about:blank',
        traceId: '',
        errors: ['Primeira', 'Segunda', 'Terceira'].map((message) => ({
          field: '/etapas/0',
          code: codigo,
          message,
        })),
      });
      tela.componentRef.setInput('recusas', recusas.deCampo);
      tela.componentRef.setInput('documentoEnviado', enviada);
      tela.detectChanges();
      const grupos = (tela.nativeElement as HTMLElement).querySelectorAll('section > fieldset');
      expect(grupos[0].textContent).not.toContain('Primeira');
      expect(grupos[1].textContent).toMatch(/Primeira[\s\S]*Segunda[\s\S]*Terceira/);
    },
  );
});
