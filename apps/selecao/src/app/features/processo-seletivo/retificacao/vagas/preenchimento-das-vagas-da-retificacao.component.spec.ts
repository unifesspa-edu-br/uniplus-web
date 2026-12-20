import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { apiOk } from '@uniplus/shared-core/http';
import { HttpHeaders } from '@angular/common/http';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { By } from '@angular/platform-browser';
import { RegraDoPreenchimentoComponent } from '../../wizard/shared/preenchimento-das-vagas/regra-do-preenchimento.component';
import { configuracaoDoEnvio } from '../configuracao-do-envio';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../wizard/shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { PreenchimentoDasVagasDaRetificacaoComponent } from './preenchimento-das-vagas-da-retificacao.component';
import { RegrasDeDistribuicaoDoDocumento } from './regras-de-distribuicao-do-documento.service';

const aberta = signal(false);
const situacao = signal<'pronta' | 'falhou'>('pronta');
const regras = signal<RegraCatalogoDto[]>([]);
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

beforeEach(() => {
  aberta.set(false);
  situacao.set('pronta');
  regras.set([]);
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: ModalidadesApi,
        useValue: {
          listar: () =>
            of(apiOk([{ codigo: 'A', nome: 'Ampla concorrência' }], 200, new HttpHeaders())),
        },
      },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  TestBed.overrideComponent(PreenchimentoDasVagasDaRetificacaoComponent, {
    remove: { providers: [CatalogoDasRegrasDoPreenchimento, RegrasDeDistribuicaoDoDocumento] },
    add: {
      providers: [
        {
          provide: CatalogoDasRegrasDoPreenchimento,
          useValue: { regras, situacao, carregar: vi.fn() },
        },
        {
          provide: RegrasDeDistribuicaoDoDocumento,
          useValue: { situacao: signal('pronta'), temOfertaAberta: aberta, tentarDeNovo: vi.fn() },
        },
      ],
    },
  });
});

it('grava no documento a regra que completa o bloco e mostra ordem e quadro dele', () => {
  regras.set([ocupacao, { ...ocupacao, codigo: 'P' }, quadro]);
  montar(['A']);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  fixture.debugElement
    .query(By.directive(RegraDoPreenchimentoComponent))
    .componentInstance.escolher.emit({ codigo: 'O', versao: '1' });
  fixture.detectChanges();
  expect(
    TestBed.inject(RetificacaoEmEdicao).documento()?.preenchimentoDasVagas?.ordemDeOcupacao,
  ).toEqual(['A']);
  expect(
    TestBed.inject(RetificacaoEmEdicao).documento()?.preenchimentoDasVagas?.quadroDeRemanejamento,
  ).toEqual([{ modalidadeCodigo: 'A', destinos: [] }]);
  expect(fixture.nativeElement.querySelector('sel-ordem-de-ocupacao').textContent).toContain(
    'A — Ampla concorrência',
  );
  expect(fixture.nativeElement.querySelector('tbody').textContent).toContain(
    'A — Ampla concorrência',
  );
});

it('mostra no DOM o mesmo que a configuração do envio leva', () => {
  regras.set([ocupacao, quadro]);
  const documento = {
    distribuicaoVagas: [{ modalidades: [{ codigo: 'A' }] }],
    preenchimentoDasVagas: {
      regraDeOcupacao: { codigo: 'O', versao: '1' },
      regraDoQuadroDeRemanejamento: { codigo: 'Q', versao: '1' },
      ordemDeOcupacao: ['DOCUMENTO'],
      quadroDeRemanejamento: [{ modalidadeCodigo: 'DOCUMENTO', destinos: ['DESTINO'] }],
    },
  } as unknown as DocumentoDaConfiguracao;
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  const atual = edicao.documento();
  if (!atual) throw new Error('Documento ausente');
  const enviado = configuracaoDoEnvio(atual).preenchimentoDasVagas;
  if (!enviado?.quadroDeRemanejamento) throw new Error('Preenchimento ausente');
  expect(
    Array.from(fixture.nativeElement.querySelectorAll('sel-ordem-de-ocupacao li'), (li) =>
      (li as HTMLElement).textContent?.trim(),
    ),
  ).toEqual(enviado.ordemDeOcupacao);
  const linha = fixture.nativeElement.querySelector('tbody tr');
  expect(linha.querySelector('th').textContent.trim()).toBe(
    enviado.quadroDeRemanejamento[0].modalidadeCodigo,
  );
  expect(
    Array.from(linha.querySelectorAll('li'), (li) => (li as HTMLElement).textContent?.trim()),
  ).toEqual(enviado.quadroDeRemanejamento[0].destinos);
});

function montar(modalidades: string[]): HTMLElement {
  const documento = {
    distribuicaoVagas: [{ modalidades: modalidades.map((codigo) => ({ codigo })) }],
  } as unknown as DocumentoDaConfiguracao;
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento,
  });
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDaRetificacaoComponent);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

it('oculta a seção quando não há modalidades ofertadas', () => {
  expect(montar([]).querySelector('section')).toBeNull();
});

it('explica a indisponibilidade da gravação para distribuição institucional sem controles editáveis', () => {
  aberta.set(true);
  const tela = montar(['A']);
  expect(tela.textContent?.replace(/\s+/g, ' ')).toContain(
    'O preenchimento das vagas ainda não pode ser gravado quando as modalidades são escolhidas pelo processo (regra «Distribuição institucional»). Se o processo ainda não tem o preenchimento, a retificação não pode ser enviada.',
  );
  expect(tela.querySelector('input:not(:disabled)')).toBeNull();
});

it('oferece nova tentativa quando o catálogo falha', () => {
  situacao.set('falhou');
  expect(montar(['A']).textContent).toContain('Carregar de novo');
});
