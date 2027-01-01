import { of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { OrigemCandidatosCodigo, NotasDoEnemApi } from '@uniplus/shared-data/selecao';
import {
  configurarPagina,
  idsRepetidos,
  montarPagina,
  type Montagem,
} from './processo-seletivo.page.testing';
import { PASSOS } from './wizard/processo-seletivo.data';
import { CatalogosDeClassificacao } from './wizard/passos/classificacao/catalogos-de-classificacao.service';
import { GravacaoDasEdicoes } from './wizard/passos/classificacao/gravacao-das-edicoes.service';

const PASSO_FORMULA = PASSOS.findIndex((passo) => passo.rotulo === 'Fórmula e precisão');

function definirOrigem(montagem: Montagem): void {
  montagem.store.patchObjectSection('identificacao', {
    origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
  });
}

function abrirFormula(): Montagem {
  const montagem = montarPagina();
  definirOrigem(montagem);
  montagem.store.patchObjectSection('classificacao', {
    baseadoEmEnem: true,
    regraCalculoCodigo: 'FORMULA_MEDIA_PONDERADA',
    regraCalculoVersao: '1.0',
    edicoesEnem: ['2023', '2024'],
  });
  montagem.store.classificacao.baseadaEmEnemGravada.set(true);
  montagem.store.goTo(PASSO_FORMULA);
  montagem.fixture.detectChanges();
  return montagem;
}

function conferirIds(montagem: Montagem): void {
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  expect(pagina.querySelector('sel-edicoes-do-enem')).not.toBeNull();
  expect(pagina.querySelector('sel-peso-por-area')).not.toBeNull();
  expect(idsRepetidos(pagina)).toEqual([]);
  const ids = new Set([...pagina.querySelectorAll('[id]')].map((elemento) => elemento.id));
  // As referências dos demais passos são verificadas nos testes de cada passo.
  for (const elemento of pagina.querySelectorAll('sel-step-formula [aria-describedby]')) {
    for (const id of (elemento.getAttribute('aria-describedby') ?? '').trim().split(/\s+/)) {
      expect(ids.has(id), `Descrição inexistente: ${id}`).toBe(true);
    }
  }
}

beforeEach(async () => {
  await configurarPagina();
  TestBed.overrideProvider(NotasDoEnemApi, {
    useValue: { listarLeiautes: () => of({ ok: true, data: [] }) },
  });
});
afterEach(() => TestBed.resetTestingModule());

it('mantém ids únicos e descrições existentes sem motivo ativo', () => {
  conferirIds(abrirFormula());
});

it('mantém ids únicos e descrições existentes durante a edição parada e os carregamentos', () => {
  const montagem = abrirFormula();
  const catalogos = montagem.fixture.debugElement.injector.get(CatalogosDeClassificacao);
  montagem.store.salvando.set(true);
  catalogos.formula.carregando.set(true);
  catalogos.pesosCarregando.set(true);
  montagem.fixture.detectChanges();
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  expect(pagina.querySelector('#formula-catalogos-carregando')).not.toBeNull();
  expect(pagina.querySelector('#peso-area-lista-carregando')).not.toBeNull();
  conferirIds(montagem);
});

it('mantém ids únicos e descrições existentes durante a gravação de duas edições do ENEM', () => {
  const montagem = abrirFormula();
  montagem.fixture.debugElement.injector.get(GravacaoDasEdicoes).gravando.set(true);
  montagem.fixture.detectChanges();
  const edicoes = (montagem.fixture.nativeElement as HTMLElement).querySelector(
    'sel-edicoes-do-enem',
  );
  expect(edicoes?.textContent).toContain('2023');
  expect(edicoes?.textContent).toContain('2024');
  expect(edicoes?.querySelector('[aria-disabled="true"]')).not.toBeNull();
  conferirIds(montagem);
});
