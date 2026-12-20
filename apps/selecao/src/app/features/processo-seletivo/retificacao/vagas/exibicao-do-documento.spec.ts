import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import {
  TipoRegraCodigo,
  type DocumentoDaConfiguracao,
  type RegraCatalogoDto,
} from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { PreenchimentoDasVagasDaRetificacao } from './preenchimento-das-vagas-da-retificacao.service';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';
import { conjuntoDoDocumentoParaTeste } from './conjunto-do-documento.testing';

const ocupacao = {
  codigo: 'O',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS },
  ordemDeOcupacao: ['A'],
} as unknown as RegraCatalogoDto;
const quadro = {
  codigo: 'Q',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
} as unknown as RegraCatalogoDto;
const momento = {
  codigo: 'M',
  versao: '1',
  tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
} as unknown as RegraCatalogoDto;
const regras = signal<RegraCatalogoDto[]>([]);
const documento = {
  distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
} as unknown as DocumentoDaConfiguracao;

beforeEach(() => {
  regras.set([ocupacao, quadro, momento]);
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: {
      providers: [
        PreenchimentoDasVagasDaRetificacao,
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: { regras, situacao: signal('pronta'), carregar: vi.fn() },
        },
        {
          provide: RegrasDeDistribuicaoDoDocumento,
          useFactory: () => ({
            conjunto: conjuntoDoDocumentoParaTeste(),
            situacao: signal('pronta'),
            temOfertaAberta: signal(false),
            tentarDeNovo: vi.fn(),
          }),
        },
      ],
    },
  });
});

function abrir(doc: DocumentoDaConfiguracao): RetificacaoEmEdicao {
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento: doc });
  return edicao;
}

it('sem edição aberta nenhum controle muda a tela ou o documento', () => {
  regras.set([
    ocupacao,
    { ...ocupacao, codigo: 'P' },
    quadro,
    { ...quadro, codigo: 'R' },
    momento,
    { ...momento, codigo: 'N' },
  ]);
  const edicao = abrir(documento);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  edicao.base.set(null);
  fixture.detectChanges();
  const antes = fixture.nativeElement.textContent;
  const anterior = edicao.documento();
  const radios: HTMLInputElement[] = Array.from(
    fixture.nativeElement.querySelectorAll('input[type="radio"]'),
  );
  const marcados = radios.map((radio) => radio.checked);
  for (const grupo of ['ocupacao', 'quadro', 'momento']) {
    const controles = fixture.nativeElement.querySelectorAll(`[data-grupo-foco="${grupo}"] input`);
    const controle = controles[controles.length - 1];
    expect(controle).toBeTruthy();
    controle.click();
  }
  fixture.detectChanges();
  expect(radios.map((radio) => radio.checked)).toEqual(marcados);
  expect(fixture.nativeElement.textContent).toBe(antes);
  expect(edicao.documento()).toEqual(anterior);
});

it.each([
  ['ocupação', ocupacao, 'ocupacao', 'Não informada'],
  ['momento', momento, 'momento', 'Sem regra de momento'],
])('regra única de %s ausente do bloco não aparece escolhida', (_nome, regra, grupo, texto) => {
  regras.set([regra as RegraCatalogoDto]);
  abrir({ ...documento, preenchimentoDasVagas: {} } as DocumentoDaConfiguracao);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector(`[data-grupo-foco="${grupo}"]`).textContent).toContain(
    texto,
  );
});

it.each([true, false])(
  'ao clicar em outra regra só emite alteração quando grava: %s',
  (formaBloco) => {
    regras.set([ocupacao, { ...ocupacao, codigo: 'P' }, quadro]);
    const bloco = {
      regraDeOcupacao: { codigo: 'O', versao: '1' },
      regraDoQuadroDeRemanejamento: { codigo: formaBloco ? 'Q' : 'ausente', versao: '1' },
      ordemDeOcupacao: ['A'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
    };
    const edicao = abrir({ ...documento, preenchimentoDasVagas: bloco } as DocumentoDaConfiguracao);
    const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
    const emitido = vi.fn();
    fixture.componentInstance.regraAlterada.subscribe(emitido);
    fixture.detectChanges();
    const radios = fixture.nativeElement.querySelectorAll(
      '[data-grupo-foco="ocupacao"] input[type="radio"]',
    );
    expect(radios.length).toBe(2);
    radios[1].click();
    fixture.detectChanges();
    expect(emitido).toHaveBeenCalledTimes(formaBloco ? 1 : 0);
    expect(edicao.documento()?.preenchimentoDasVagas?.regraDeOcupacao?.codigo).toBe(
      formaBloco ? 'P' : 'O',
    );
  },
);
