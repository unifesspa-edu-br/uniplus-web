import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { focarPrimeiraRecusa } from '../foco-da-primeira-recusa';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';

const substitutos = [
  {
    provide: CatalogoDasRegrasDoPreenchimento,
    useValue: { regras: signal([]), situacao: signal('pronta'), carregar: vi.fn() },
  },
  {
    provide: RegrasDeDistribuicaoDoDocumento,
    useFactory: () => ({
      conjunto: conjuntoDoDocumentoParaTeste(),
      situacao: signal('pronta'),
      temOfertaAberta: signal(false),
    }),
  },
];

beforeEach(() => {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: { providers: [PreenchimentoDasVagasDaRetificacao, ...substitutos] },
  });
});

function abrirDocumento(): void {
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: {
      regraDeOcupacao: { codigo: 'O', versao: '1' },
      regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
      ordemDeOcupacao: ['A'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
    },
  } as unknown as DocumentoDaConfiguracao;
  TestBed.inject(RetificacaoEmEdicao).abrir({ id: 'processo', versao: 1, etag: 'v', documento });
}

function recusa(campo: string) {
  return {
    campo: `/preenchimentoDasVagas${campo ? '/' + campo : ''}`,
    codigo: 'erro',
    mensagem: 'Recusa',
    pagina: 'vagas',
    ordem: 0,
    resposta: 1,
    origem: 'publicacao',
    aConferir: false,
  };
}

function abrirSemBloco(temModalidade: boolean): void {
  const documento = temModalidade
    ? { distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }] }
    : {};
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'p',
    versao: 1,
    etag: 'v',
    documento: documento as DocumentoDaConfiguracao,
  });
}

it.each([
  ['ordemDeOcupacao/0', 'sel-ordem-de-ocupacao li'],
  ['quadroDeRemanejamento/0', 'tbody td div'],
  ['regraDeOcupacao', '[data-ordem-da-recusa]'],
  ['', '[role="alert"]'],
])('foca a recusa de %s no próprio elemento', (campo, seletor) => {
  abrirDocumento();
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.componentRef.setInput('recusas', [recusa(campo)]);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  document.body.appendChild(tela);
  expect(focarPrimeiraRecusa(tela)).toBe(true);
  expect(document.activeElement).toBe(tela.querySelector(seletor));
  tela.remove();
});

it('foca o alerta geral quando não há modalidades', () => {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'v', documento: {} as DocumentoDaConfiguracao });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.componentRef.setInput('recusas', [recusa('')]);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  document.body.appendChild(tela);
  expect(focarPrimeiraRecusa(tela)).toBe(true);
  expect(document.activeElement).toBe(tela.querySelector('[role="alert"]'));
  expect(tela.querySelector('fieldset')).toBeNull();
  tela.remove();
});

const documentoComDuasLinhas = {
  distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }, { codigo: 'B' }] }],
  preenchimentoDasVagas: {
    regraDeOcupacao: { codigo: 'O', versao: '1' },
    regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
    ordemDeOcupacao: ['A', 'B'],
    quadroDeRemanejamento: [
      { modalidadeCodigo: 'A', destinos: [] },
      { modalidadeCodigo: 'B', destinos: [] },
    ],
  },
} as unknown as DocumentoDaConfiguracao;

it.each(['ordemDeOcupacao', 'quadroDeRemanejamento'])(
  'mostra e foca no alerta a recusa de índice inexistente em %s',
  (campo) => {
    TestBed.inject(RetificacaoEmEdicao).abrir({
      id: 'p',
      versao: 1,
      etag: 'v',
      documento: documentoComDuasLinhas,
    });
    const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
    fixture.componentRef.setInput('recusas', [recusa(`${campo}/99`)]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    document.body.appendChild(tela);
    expect(tela.querySelector('[role="alert"]')?.textContent).toContain('Recusa');
    expect(focarPrimeiraRecusa(tela)).toBe(true);
    expect(document.activeElement).toBe(tela.querySelector('[role="alert"]'));
    tela.remove();
  },
);

it.each([
  ['regraDeOcupacao', false],
  ['ordemDeOcupacao/1', true],
  ['quadroDeRemanejamento/0', true],
])('foca o alerta para %s quando o destino está ausente', (campo, temModalidade) => {
  abrirSemBloco(temModalidade);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.componentRef.setInput('recusas', [recusa(campo)]);
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  document.body.appendChild(tela);
  expect(tela.querySelector('[role="alert"]')?.textContent).toContain('Recusa');
  expect(focarPrimeiraRecusa(tela)).toBe(true);
  expect(document.activeElement).toBe(tela.querySelector('[role="alert"]'));
  if (!temModalidade) expect(tela.querySelector('fieldset')).toBeNull();
  tela.remove();
});
