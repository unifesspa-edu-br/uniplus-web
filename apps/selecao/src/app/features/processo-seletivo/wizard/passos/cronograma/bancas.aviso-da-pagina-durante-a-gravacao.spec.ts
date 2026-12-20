import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  configurarPagina,
  gravarSemResposta,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { fase, ID_BANCA_HETERO, TIPOS_DE_FASE } from '../fase/fase.testing';
import { CronogramaPassoComponent } from './cronograma.component';
import { ExpansaoDoCronograma } from './servicos/expansao-do-cronograma.service';
import { CatalogoDeFases } from './catalogos/catalogo-de-fases.service';
import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';

const BANCA = {
  id: null,
  identificadorLocal: 'primeira',
  copiaDoTipo: null,
  tipoBancaId: ID_BANCA_HETERO,
  consequenciaDaAusencia: null,
  regraDeDeliberacao: null,
};
const BANCAS = [BANCA, { ...BANCA, identificadorLocal: 'segunda' }];
const CRONOGRAMA = {
  fases: [
    fase({
      codigo: 'AVALIACAO',
      bancasRequeridas: BANCAS.map((banca) => ({ ...banca, categoriasDocumentoIds: [] })),
    }),
  ],
  etapas: [
    {
      id: null,
      chave: null,
      nome: 'Etapa',
      ordem: 1,
      faseCodigo: 'AVALIACAO',
      carater: CaraterEtapaCodigo.CLASSIFICATORIA,
      tipoEtapaOrigemId: 'tipo',
      peso: '1',
      notaMinima: '',
      inicio: '',
      fim: '',
      produtos: [],
      bancas: BANCAS,
      recursos: [],
      tiposDeDecisao: [],
    },
  ],
};

function abrirPagina() {
  const tela = montarPagina();
  tela.store.patchObjectSection('cronograma', CRONOGRAMA);
  tela.store.irParaFase('AVALIACAO');
  tela.fixture.detectChanges();
  const passo = tela.fixture.debugElement.query(By.directive(CronogramaPassoComponent));
  passo.injector.get(CatalogoDeFases).fases.set(TIPOS_DE_FASE as unknown as TipoFaseDto[]);
  const expansao = passo.injector.get(ExpansaoDoCronograma);
  expansao.expandirTodasAsFases([0]);
  expansao.alternarEtapa(0);
  tela.fixture.detectChanges();
  return { ...tela, pagina: tela.fixture.nativeElement as HTMLElement };
}

function grupos(pagina: HTMLElement): HTMLElement[] {
  const listas = [...pagina.querySelectorAll('sel-lista-de-bancas select[id$="-tipo"]')].map(
    (campo) => {
      const grupo = campo.closest<HTMLElement>('[role=group]');
      if (!grupo) throw new Error('Grupo da lista ausente');
      return grupo;
    },
  );
  const regras = [...pagina.querySelectorAll<HTMLElement>('sel-regra-de-deliberacao [role=group]')];
  expect(listas).toHaveLength(2);
  expect(regras).toHaveLength(4);
  return [...listas, ...regras];
}

describe('Aviso da página nas bancas da fase e da etapa', () => {
  beforeEach(configurarPagina);

  it('descreve os grupos e botões durante a gravação', () => {
    const tela = abrirPagina();
    tela.store.salvando.set(true);
    tela.fixture.detectChanges();
    const id = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    const aviso = tela.pagina.querySelectorAll(`[id="${id}"]`);
    expect(aviso).toHaveLength(1);
    expect(aviso[0].textContent?.trim()).toContain('Aguarde a ação em andamento terminar.');
    for (const grupo of grupos(tela.pagina)) {
      expect(grupo.getAttribute('aria-describedby')?.split(/\s+/)).toContain(id);
    }
    const botoes = [
      ...tela.pagina.querySelectorAll<HTMLButtonElement>('sel-lista-de-bancas button'),
    ].filter((botao) => botao.textContent?.trim() === 'Acrescentar banca');
    expect(botoes).toHaveLength(2);
    for (const botao of botoes) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.disabled).toBe(false);
      expect(botao.tabIndex).toBe(0);
      expect(botao.getAttribute('aria-describedby')?.split(/\s+/)).toContain(id);
    }
  });

  it('referencia identificadores únicos e existentes nos grupos', () => {
    const tela = abrirPagina();
    tela.store.salvando.set(true);
    tela.fixture.detectChanges();
    expect(idsRepetidos(tela.pagina)).toEqual([]);
    const ids = [...tela.pagina.querySelectorAll('[id]')].map((elemento) => elemento.id);
    for (const grupo of grupos(tela.pagina)) {
      expect(grupo.getAttribute('aria-describedby')?.split(/\s+/)).toContain(
        IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      );
      for (const elemento of [
        grupo,
        ...grupo.querySelectorAll('[aria-describedby], [aria-labelledby]'),
      ]) {
        for (const atributo of ['aria-describedby', 'aria-labelledby']) {
          for (const id of (elemento.getAttribute(atributo) ?? '').split(/\s+/).filter(Boolean)) {
            expect(ids.filter((existente) => existente === id)).toHaveLength(1);
          }
        }
      }
    }
  });

  it('remove o aviso e libera os controles ao terminar a gravação', () => {
    const tela = abrirPagina();
    tela.store.salvando.set(true);
    tela.fixture.detectChanges();
    for (const grupo of grupos(tela.pagina))
      expect(grupo.getAttribute('aria-describedby')?.split(/\s+/)).toContain(
        IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      );
    tela.store.salvando.set(false);
    tela.fixture.detectChanges();
    expect(
      tela.pagina.querySelector(`[id="${IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento}"]`),
    ).toBeNull();
    for (const grupo of grupos(tela.pagina)) {
      expect(grupo.getAttribute('aria-describedby')).toBeNull();
      for (const campo of grupo.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'input, select',
      ))
        expect(campo.disabled).toBe(false);
    }
    for (const botao of tela.pagina.querySelectorAll('sel-lista-de-bancas button'))
      expect(botao.getAttribute('aria-disabled')).toBeNull();
  });

  it('descreve os grupos com o aviso de gravação sem resposta', async () => {
    const tela = abrirPagina();
    await gravarSemResposta(tela);
    const aviso = tela.pagina.querySelector(
      `[id="${IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta}"]`,
    );
    expect(aviso?.textContent?.trim()).toContain(
      'Não foi possível confirmar se a gravação foi registrada.',
    );
    for (const grupo of grupos(tela.pagina)) {
      const id = grupo.getAttribute('aria-describedby')?.split(/\s+/)[0];
      expect(id).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
      expect(tela.pagina.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    }
  });
});
