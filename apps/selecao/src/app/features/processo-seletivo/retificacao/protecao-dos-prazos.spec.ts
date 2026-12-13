import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { DatasDaRetificacaoComponent } from './datas-da-retificacao.component';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'TIPO',
  noMesmoMomentoDaAnterior: false,
  inicio: '2027-01-01T12:00:00Z',
  fim: '2027-01-02T12:00:00Z',
};
const etapa = { chave: 'etapa', faseChave: 'fase', inicio: fase.inicio, fim: fase.fim };

function configurar(situacao: string): void {
  TestBed.configureTestingModule({
    imports: [DatasDaRetificacaoComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: LeituraDaVersaoVigente, useValue: andamento(situacao) },
    ],
  });
}

function andamento(situacao: string) {
  return {
    andamentoConhecido: () => true,
    faseConcluida: () => situacao === 'CONCLUIDA',
    andamentoDasFases: signal(new Map([['fase', situacao]])),
  };
}

function abrir(nova: boolean): void {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  edicao.abrir({
    ...base,
    documento: {
      ...base.documento,
      cronograma: { fases: nova ? [] : [fase] },
      etapas: nova ? [] : [etapa],
    },
  });
  if (nova) edicao.aplicar(incluirPartes);
}

function incluirPartes(documento: ReturnType<typeof baseDaRetificacao>['documento']) {
  return { ...documento, cronograma: { fases: [fase] }, etapas: [etapa] };
}

function montar(situacao: string, nova = false) {
  configurar(situacao);
  abrir(nova);
  const tela = TestBed.createComponent(DatasDaRetificacaoComponent);
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

it.each(['EM_ANDAMENTO', 'CONCLUIDA'])('mantém fixo o início da fase %s', (situacao) => {
  const tela = montar(situacao);
  expect(tela.querySelector<HTMLInputElement>('#retificacao-parte-fase input')?.readOnly).toBe(
    true,
  );
  expect(tela.textContent).toContain('O início de uma fase que já começou não muda.');
});

it('permite editar o início de fase e etapa novas', () => {
  const tela = montar('CONCLUIDA', true);
  expect(tela.querySelector<HTMLInputElement>('#retificacao-parte-fase input')?.readOnly).toBe(
    false,
  );
  expect(tela.querySelector<HTMLInputElement>('#retificacao-parte-etapa input')?.readOnly).toBe(
    false,
  );
});
