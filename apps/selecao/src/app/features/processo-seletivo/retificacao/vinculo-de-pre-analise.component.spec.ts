import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { VinculoDePreAnaliseComponent } from './vinculo-de-pre-analise.component';

const documento = {
  cronograma: { fases: [{ chave: 'fase', tipoFaseNome: 'Análise' }] },
  etapas: [
    { chave: 'analise', nome: 'Análise', faseChave: 'fase' },
    { chave: 'conferencia', nome: 'Conferência', carater: 'CONFERENCIA' },
  ],
} as unknown as DocumentoDaConfiguracao;

function configurar(conhecida: boolean, concluida: boolean): void {
  TestBed.configureTestingModule({
    imports: [VinculoDePreAnaliseComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: {
          andamentoConhecido: () => conhecida,
          faseConcluida: () => concluida,
        },
      },
    ],
  });
}

function montar(parte: 'fase' | 'etapa', conhecida = true, concluida = false) {
  configurar(conhecida, concluida);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const tela = TestBed.createComponent(VinculoDePreAnaliseComponent);
  tela.componentRef.setInput('parte', {
    parte,
    chave: parte === 'fase' ? 'fase' : 'analise',
    posicao: 0,
  });
  tela.detectChanges();
  const selecao = (tela.nativeElement as HTMLElement).querySelector('select');
  if (!selecao) throw new Error('Seleção ausente');
  return { edicao, selecao };
}

function parteDoDocumento(valor: DocumentoDaConfiguracao | null, parte: 'fase' | 'etapa') {
  return parte === 'fase' ? valor?.cronograma?.fases?.[0] : valor?.etapas?.[0];
}

describe('Vínculo de pré-análise', () => {
  it.each(['fase', 'etapa'] as const)('altera somente o vínculo da %s', (parte) => {
    const { edicao, selecao } = montar(parte);
    selecao.value = 'conferencia';
    selecao.dispatchEvent(new Event('change'));
    const atual = parteDoDocumento(edicao.documento(), parte);
    const original = parteDoDocumento(documento, parte);
    expect(atual).toEqual({ ...original, etapaDePreAnaliseChave: 'conferencia' });
    selecao.value = '';
    selecao.dispatchEvent(new Event('change'));
    const removido = parteDoDocumento(edicao.documento(), parte);
    expect(removido).toEqual(original);
  });
  it.each([
    [true, true],
    [false, false],
  ])('não grava em consulta', (conhecida, concluida) => {
    const { edicao, selecao } = montar('etapa', conhecida, concluida);
    expect(selecao.disabled).toBe(true);
    selecao.value = 'conferencia';
    selecao.dispatchEvent(new Event('change'));
    expect(edicao.documento()).toBe(documento);
  });
});
