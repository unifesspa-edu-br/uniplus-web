import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { AvisoDaReleituraComponent } from './aviso-da-releitura.component';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import { ReleituraDaRetificacao } from './releitura-da-retificacao.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { recuperarInclusao } from './configuracao-preparada/recuperacao-de-inclusao';

const documento = { formato: 'uniplus.selecao.configuracao' as const, versaoFormato: 1 as const };
const base = { id: 'processo', versao: 1, etag: 'versao', documento };
const etapa = {
  chave: 'nova',
  nome: 'Minha etapa',
  bancas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO' }],
};

it('inclui novamente a etapa e suas configurações pelo aviso', () => {
  const { tela, edicao } = preparar();
  edicao.aplicar((atual) => ({ ...atual, etapas: [] }));
  tela.detectChanges();
  const botao = tela.nativeElement.querySelector('[aria-label="Incluir de novo Minha etapa"]');
  expect(botao).not.toBeNull();
  botao.click();
  tela.detectChanges();
  expect(edicao.documento()?.etapas).toEqual([etapa]);
});

function prepararProvedores(): void {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      ReleituraDaRetificacao,
      { provide: LeituraDaVersaoVigente, useValue: {} },
      {
        provide: PublicacaoDaRetificacao,
        useFactory: () => ({ edicao: TestBed.inject(RetificacaoEmEdicao) }),
      },
    ],
  });
}

function preparar() {
  prepararProvedores();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(base);
  edicao.aplicar((atual) => ({ ...atual, etapas: [etapa] }));
  const troca = edicao.trocarBase({
    ...base,
    documento: { ...documento, etapas: [{ chave: 'nova', nome: 'Publicada' }] },
  });
  TestBed.inject(ReleituraDaRetificacao).inclusoesEmConflito.set(troca.inclusoesEmConflito);
  const tela = TestBed.createComponent(AvisoDaReleituraComponent);
  tela.componentRef.setInput('enderecoDaConsulta', ['/']);
  return { tela, edicao };
}

it('explica quando a etapa publicada ocupa o lugar da inclusão', () => {
  const { tela, edicao } = preparar();
  tela.detectChanges();
  tela.nativeElement.querySelector('[aria-label="Incluir de novo Minha etapa"]').click();
  tela.detectChanges();
  expect(edicao.documento()?.etapas?.[0].nome).toBe('Publicada');
  expect(tela.nativeElement.textContent).toContain('Publicada');
});

it('não associa a etapa à fase incluída por outra pessoa', () => {
  const pendente = prepararEtapaPendente();
  const atual = { ...documento, cronograma: { fases: [{ ...fase, tipoFaseNome: 'Outra fase' }] } };
  expect(
    recuperarInclusao(atual, pendente, { parte: 'etapa', chave: 'nova', nome: 'Minha etapa' }),
  ).toBeNull();
});

function prepararEtapaPendente() {
  const pendente = {
    ...documento,
    cronograma: { fases: [fase] },
    etapas: [{ ...etapa, faseChave: 'fase' }],
  };
  return pendente;
}

const fase = {
  chave: 'fase',
  tipoFaseCodigo: 'TIPO',
  tipoFaseNome: 'Minha fase',
  noMesmoMomentoDaAnterior: false,
};
const documentoComFase = { ...documento, cronograma: { fases: [fase] } };
function prepararFaseConcorrente() {
  prepararProvedores();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(base);
  edicao.aplicar((atual) => ({
    ...atual,
    ...documentoComFase,
    etapas: [{ ...etapa, faseChave: 'fase' }],
  }));
  const troca = edicao.trocarBase({ ...base, documento: documentoComFase });
  TestBed.inject(ReleituraDaRetificacao).inclusoesEmConflito.set(troca.inclusoesEmConflito);
  const tela = TestBed.createComponent(AvisoDaReleituraComponent);
  tela.componentRef.setInput('enderecoDaConsulta', ['/']);
  return { tela, edicao };
}

it('não inclui a etapa sob a fase concorrente ainda que os dados sejam iguais', () => {
  const { tela, edicao } = prepararFaseConcorrente();
  tela.detectChanges();
  tela.nativeElement.querySelector('[aria-label="Incluir de novo Minha etapa"]').click();
  tela.detectChanges();
  expect(edicao.documento()?.etapas ?? []).toEqual([]);
  expect(tela.nativeElement.textContent).toContain('Minha fase');
});
