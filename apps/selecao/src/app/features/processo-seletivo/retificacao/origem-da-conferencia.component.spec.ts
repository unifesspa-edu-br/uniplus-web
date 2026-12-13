import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = {
  cronograma: { fases: [{ chave: 'fase', tipoFaseNome: 'Inscrição' }] },
  etapas: [
    { chave: 'origem', nome: 'Inscrição' },
    {
      chave: 'conferencia',
      nome: 'Conferência',
      carater: 'CONFERENCIA',
      faseChave: 'fase',
      faseProdutoraChave: 'fase',
      outro: 'preservado',
    },
  ],
} as unknown as DocumentoDaConfiguracao;

function montar(concluida: boolean) {
  configurarProvedores(concluida);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const tela = TestBed.createComponent(DatasDaRetificacaoComponent);
  tela.detectChanges();
  return { edicao, tela };
}

function configurarProvedores(concluida: boolean): void {
  TestBed.configureTestingModule({
    imports: [DatasDaRetificacaoComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => concluida },
      },
    ],
  });
}

function selecionarEtapaProdutora(elemento: HTMLElement): void {
  const selecao = elemento.querySelector<HTMLSelectElement>('#origem-conferencia-1-selecao');
  if (!selecao) throw new Error('Seleção ausente');
  selecao.value = 'origem';
  selecao.dispatchEvent(new Event('change'));
}

describe('Origem da conferência', () => {
  it('permite editar a conferência de fase nova sem andamento', () => {
    const { tela, edicao } = montar(false);
    vi.spyOn(TestBed.inject(LeituraDaVersaoVigente), 'andamentoConhecido').mockReturnValue(false);
    const base = edicao.base();
    if (!base) throw new Error('Base ausente');
    edicao.abrir({ ...base, documento: { ...documento, cronograma: { fases: [] }, etapas: [] } });
    edicao.aplicar(() => documento);
    tela.detectChanges();
    const radio = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#origem-conferencia-1-etapa',
    );
    expect(radio?.matches(':disabled')).toBe(false);
  });
  it('oculta datas próprias e mantém os demais dados ao trocar a origem', () => {
    const { tela, edicao } = montar(false);
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('#retificacao-etapa-1-inicio')).toBeNull();
    expect(elemento.textContent).toContain('O prazo vem dos formulários');
    elemento.querySelector<HTMLInputElement>('#origem-conferencia-1-etapa')?.click();
    tela.detectChanges();
    selecionarEtapaProdutora(elemento);
    expect(edicao.documento()?.etapas?.[1]).toMatchObject({
      etapaProdutoraChave: 'origem',
      outro: 'preservado',
    });
    expect(edicao.documento()?.etapas?.[1]).not.toHaveProperty('faseProdutoraChave');
  });
  it('impede a edição de uma fase concluída', () => {
    const { tela, edicao } = montar(true);
    const radio = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '#origem-conferencia-1-etapa',
    );
    expect(radio?.matches(':disabled')).toBe(true);
    radio?.dispatchEvent(new Event('change'));
    expect(edicao.documento()).toBe(documento);
  });
});
