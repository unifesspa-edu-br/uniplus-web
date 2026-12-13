import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PreAnaliseDosFormulariosComponent } from './pre-analise-dos-formularios.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = {
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        noMesmoMomentoDaAnterior: false,
      },
    ],
  },
  formularios: [{ codigo: 'formulario', titulo: 'Documentos', faseChave: 'fase' }],
  etapas: [{ chave: 'conferencia', nome: 'Conferência', carater: 'CONFERENCIA' }],
} as unknown as DocumentoDaConfiguracao;

function montar(concluida: boolean) {
  TestBed.configureTestingModule({
    imports: [PreAnaliseDosFormulariosComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => concluida },
      },
    ],
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const tela = TestBed.createComponent(PreAnaliseDosFormulariosComponent);
  tela.detectChanges();
  return { edicao, tela };
}

describe('Pré-análise dos formulários', () => {
  it('permite retirar formulário de fase elegível', () => {
    const { edicao, tela } = montar(false);
    const botao = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label*="Documentos"]',
    );
    expect(botao?.getAttribute('aria-label')).toBe(
      'Retirar formulário Documentos da fase Inscrição',
    );
    botao?.click();
    expect(edicao.documento()?.formularios).toEqual([]);
  });
  it('não oferece retirada em fase concluída', () => {
    const { tela } = montar(true);
    expect((tela.nativeElement as HTMLElement).querySelector('button')).toBeNull();
  });
  it('altera somente a etapa produtora', () => {
    const { edicao, tela } = montar(false);
    const selecao = (tela.nativeElement as HTMLElement).querySelector('select');
    if (!selecao) throw new Error('Seleção ausente');
    selecao.value = 'conferencia';
    selecao.dispatchEvent(new Event('change'));
    expect(edicao.documento()?.formularios?.[0]).toEqual({
      ...documento.formularios?.[0],
      etapaProdutoraChave: 'conferencia',
    });
    expect(edicao.documento()?.etapas).toBe(documento.etapas);
  });
  it('não grava em fase concluída', () => {
    const { edicao, tela } = montar(true);
    const selecao = (tela.nativeElement as HTMLElement).querySelector('select');
    expect(selecao?.disabled).toBe(true);
    selecao?.dispatchEvent(new Event('change'));
    expect(edicao.documento()).toBe(documento);
  });
});
