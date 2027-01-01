import axe from 'axe-core';
import { conferirIds, pararEdicao } from './motivo-da-indisponibilidade.testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it } from 'vitest';
import {
  OrigemCandidatosCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { detalhe } from '../../../processo-seletivo.retomada.testing';
import { GravacaoDasEdicoes } from '../classificacao/gravacao-das-edicoes.service';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { FormulaPassoComponent } from './formula.component';
import { catalogos, encerrarMontagem, montar, type MontagemDe } from './peso-por-area.testing';

type Montagem = MontagemDe<FormulaPassoComponent>;
const campos = [
  'f-regra-calculo',
  'f-regra-arredondamento',
  'f-casas',
  'f-escala-nota-final',
  'f-ordem-alocacao',
  'f-baseado-enem',
];

async function montarFormula(): Promise<Montagem> {
  TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
    useValue: signal<string | null>('um-id-da-pagina'),
  });
  TestBed.overrideProvider(MOSTRAR_RECUSA_DO_PASSO, { useValue: () => undefined });
  TestBed.overrideProvider(GravacaoDasEdicoes, { useFactory: () => new GravacaoDasEdicoes() });
  const montagem = await montar(FormulaPassoComponent);
  montagem.componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
  montagem.fixture.detectChanges();
  return montagem;
}

function grupo(montagem: Montagem): HTMLElement {
  const elemento = montagem.el.querySelector<HTMLElement>('[role="group"]');
  expect(elemento, 'O grupo dos campos deve existir').not.toBeNull();
  if (!elemento) throw new Error('O grupo dos campos não existe.');
  return elemento;
}

function conferirCampos(montagem: Montagem, desabilitados: readonly string[]): void {
  for (const id of campos) {
    const campo = montagem.el.querySelector<HTMLInputElement | HTMLSelectElement>('#' + id);
    expect(campo, 'Campo ' + id).not.toBeNull();
    expect(campo?.disabled, 'Estado de ' + id).toBe(desabilitados.includes(id));
  }
}

function carregarCatalogos(montagem: Montagem): void {
  catalogos().formula.carregando.set(true);
  montagem.fixture.detectChanges();
}

function incluirEnem(montagem: Montagem): void {
  montagem.store.patchObjectSection('identificacao', {
    origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
  });
  montagem.componente.alternarBaseadoEmEnem(true);
  montagem.fixture.detectChanges();
  montagem.controller.match(() => true).forEach((pedido) => pedido.flush([]));
  montagem.fixture.detectChanges();
}

function conferirControlesDoGrupo(grupoDeCampos: HTMLElement): void {
  expect(
    Array.from(
      grupoDeCampos.querySelectorAll('input, select, textarea, button'),
      (campo) => campo.id,
    ).sort(),
  ).toEqual([...campos].sort());
}

afterEach(encerrarMontagem);

it('agrupa somente os seis campos com nome acessível', async () => {
  const montagem = await montarFormula();
  incluirEnem(montagem);
  const grupoDeCampos = grupo(montagem);
  const nome = montagem.el.querySelector<HTMLElement>(
    '#' + grupoDeCampos.getAttribute('aria-labelledby'),
  );
  expect(nome?.classList.contains('sr-only')).toBe(true);
  expect(nome?.textContent?.trim()).toBe('Regra de cálculo, precisão e ordem de alocação');
  conferirControlesDoGrupo(grupoDeCampos);
  for (const seletor of ['sel-edicoes-do-enem', 'sel-peso-por-area']) {
    expect(montagem.el.querySelector(seletor)).not.toBeNull();
    expect(grupoDeCampos.querySelector(seletor)).toBeNull();
  }
});

it('desabilita os campos e informa o motivo da edição parada', async () => {
  const montagem = await montarFormula();
  pararEdicao(montagem.store, montagem.fixture);
  conferirCampos(montagem, campos);
  expect(grupo(montagem).getAttribute('aria-describedby')).toBe('um-id-da-pagina');
});

function conferirAvisoDeCatalogos(montagem: Montagem): void {
  const aviso = montagem.el.querySelector<HTMLElement>('#formula-catalogos-carregando');
  expect(aviso).not.toBeNull();
  if (!aviso) return;
  expect(aviso.tagName).toBe('P');
  expect(aviso.classList.contains('field__hint')).toBe(true);
  expect(aviso.getAttribute('role')).toBeNull();
  expect(aviso.textContent?.trim()).toBe('Aguarde o carregamento dos catálogos de regras.');
  expect(aviso.hidden).toBe(false);
  expect(aviso.closest('[hidden]')).toBeNull();
  expect(aviso.classList.contains('sr-only')).toBe(false);
  expect(
    aviso.compareDocumentPosition(grupo(montagem)) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
}

it('informa o carregamento e desabilita apenas os campos dependentes dos catálogos', async () => {
  const montagem = await montarFormula();
  carregarCatalogos(montagem);
  conferirCampos(montagem, [campos[0], campos[1], campos[4]]);
  conferirAvisoDeCatalogos(montagem);
  expect(grupo(montagem).getAttribute('aria-describedby')).toBe('formula-catalogos-carregando');
});

it('prioriza somente o motivo da edição parada durante o carregamento', async () => {
  const montagem = await montarFormula();
  pararEdicao(montagem.store, montagem.fixture);
  carregarCatalogos(montagem);
  expect(grupo(montagem).getAttribute('aria-describedby')).toBe('um-id-da-pagina');
});

it('habilita os campos e não apresenta motivo quando não há indisponibilidade', async () => {
  const montagem = await montarFormula();
  conferirCampos(montagem, []);
  expect(montagem.el.querySelector('#formula-catalogos-carregando')).toBeNull();
  expect(grupo(montagem).getAttribute('aria-describedby')).toBeNull();
});

it('não apresenta grupo nem frase em consulta', async () => {
  const montagem = await montarFormula();
  carregarCatalogos(montagem);
  expect(grupo(montagem)).not.toBeNull();
  expect(montagem.el.querySelector('#formula-catalogos-carregando')).not.toBeNull();
  montagem.store.remoteSnapshot.set(
    detalhe({
      id: '123',
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    }),
  );
  montagem.fixture.detectChanges();
  expect(montagem.el.querySelector('[role="group"]')).toBeNull();
  expect(montagem.el.querySelector('#formula-catalogos-carregando')).toBeNull();
});

it('usa identificadores únicos e descrições existentes durante o carregamento', async () => {
  const montagem = await montarFormula();
  carregarCatalogos(montagem);
  expect(grupo(montagem).getAttribute('aria-describedby')).toBe('formula-catalogos-carregando');
  conferirIds(montagem.el);
});

it('não apresenta violações de acessibilidade na indisponibilidade', async () => {
  const montagem = await montarFormula();
  pararEdicao(montagem.store, montagem.fixture);
  carregarCatalogos(montagem);
  const raiz = montagem.el;
  document.body.appendChild(raiz);
  try {
    const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
    expect(resultado.violations).toEqual([]);
  } finally {
    raiz.remove();
  }
});
