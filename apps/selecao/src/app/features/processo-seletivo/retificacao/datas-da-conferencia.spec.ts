import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [{ chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false }],
  },
  etapas: [
    {
      chave: 'etapa',
      nome: 'Conferência',
      faseChave: 'fase',
      carater: 'CONFERENCIA',
      inicio: '2027-01-01T03:00:00Z',
      fim: '2027-01-02T03:00:00Z',
    },
  ],
} as DocumentoDaConfiguracao;
function configurar(consulta: boolean): void {
  TestBed.configureTestingModule({
    imports: [DatasDaRetificacaoComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => consulta },
      },
    ],
  });
}
function montar(consulta: boolean) {
  configurar(consulta);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'v', documento });
  const tela = TestBed.createComponent(DatasDaRetificacaoComponent);
  tela.detectChanges();
  const botao = Array.from((tela.nativeElement as HTMLElement).querySelectorAll('button')).find(
    (item) => item.textContent?.includes('Retirar as datas desta etapa'),
  );
  return { edicao, tela, botao };
}
it('retira apenas as datas e permite desfazer', () => {
  const { edicao, botao } = montar(false);
  expect(botao).toBeDefined();
  botao?.click();
  expect(edicao.documento()?.etapas?.[0]).toEqual({
    chave: 'etapa',
    nome: 'Conferência',
    faseChave: 'fase',
    carater: 'CONFERENCIA',
  });
  edicao.descartar();
  expect(edicao.documento()).toEqual(documento);
});
it('impede a retirada em consulta', () => {
  const { edicao, botao } = montar(true);
  expect(botao?.disabled).toBe(true);
  botao?.click();
  expect(edicao.documento()).toBe(documento);
});
