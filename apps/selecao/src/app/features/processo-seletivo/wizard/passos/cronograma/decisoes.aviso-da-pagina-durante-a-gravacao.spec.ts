import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import type { TipoFaseDto } from '@uniplus/shared-data/configuracao';
import {
  configurarPagina,
  gravarSemResposta,
  idsRepetidos,
  montarPagina,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { TIPOS_DE_FASE } from '../fase/fase.testing';
import { faseComRegra, REGRA } from '../fase/secoes/regra-de-recurso-da-fase.testing';
import { CronogramaPassoComponent } from './cronograma.component';
import { ExpansaoDoCronograma } from './servicos/expansao-do-cronograma.service';
import { CatalogoDeFases } from './catalogos/catalogo-de-fases.service';
import { ReleituraDosIdentificadores } from './servicos/releitura-dos-identificadores.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';

const REGRA_SEM_INSTANCIA = {
  ...REGRA,
  admiteInstanciaSuperior: false,
  leitura: { ...REGRA.leitura, prazoDaSegundaInstanciaSemInstanciaSuperior: true },
};

const CRONOGRAMA = {
  fases: [{ ...faseComRegra(REGRA_SEM_INSTANCIA), codigo: 'AVALIACAO' }],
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
      bancas: [],
      recursos: [REGRA_SEM_INSTANCIA],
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

function verificar(pagina: HTMLElement, id: string, presente: boolean): void {
  expect(pagina.querySelectorAll(`[id="${id}"]`)).toHaveLength(
    presente || id === IDS_DO_MOTIVO_DA_EDICAO.leituraPendente ? 1 : 0,
  );
  expect(idsRepetidos(pagina)).toEqual([]);
  for (const legenda of ['Decisões que esta fase toma', 'Decisões que esta etapa toma']) {
    const grupos = [...pagina.querySelectorAll('fieldset')].filter(
      (grupo) => grupo.querySelector('legend')?.textContent?.trim() === legenda,
    );
    expect(grupos).toHaveLength(1);
    const ids = (grupos[0].getAttribute('aria-describedby') ?? '').split(/\s+/);
    expect(ids.includes(id)).toBe(presente);
    if (presente) expect(ids[0]).toBe(id);
    const campos = [...grupos[0].querySelectorAll<HTMLInputElement>('input')];
    expect(campos.length).toBeGreaterThan(0);
    expect(campos.every((campo) => campo.disabled === presente)).toBe(true);
  }
  if (!presente) expect(pagina.querySelectorAll(`[aria-describedby~="${id}"]`)).toHaveLength(0);
}

describe('Aviso da página nas decisões da fase e da etapa', () => {
  beforeEach(configurarPagina);

  it('remove o aviso e libera os controles ao terminar a gravação', () => {
    const tela = abrirPagina();
    const id = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    tela.store.salvando.set(true);
    tela.fixture.detectChanges();
    verificar(tela.pagina, id, true);
    tela.store.salvando.set(false);
    tela.fixture.detectChanges();
    verificar(tela.pagina, id, false);
  });

  it('descreve os grupos com o aviso de gravação sem resposta', async () => {
    const tela = abrirPagina();
    await gravarSemResposta(tela);
    const id = IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta;
    verificar(tela.pagina, id, true);
    tela.fixture.debugElement.injector.get(GravacaoDoProcesso).descartar();
    tela.fixture.detectChanges();
    verificar(tela.pagina, id, false);
  });

  it('descreve os grupos com o aviso de releitura pendente', () => {
    const tela = abrirPagina();
    const id = IDS_DO_MOTIVO_DA_EDICAO.leituraPendente;
    tela.store.releituraPendente.set(true);
    tela.fixture.detectChanges();
    verificar(tela.pagina, id, true);
    tela.store.releituraPendente.set(false);
    tela.fixture.detectChanges();
    verificar(tela.pagina, id, false);
  });

  it.each(['fases', 'etapas'] as const)(
    'descreve e bloqueia as decisões durante a releitura dos identificadores de %s',
    (escopo) => {
      const tela = abrirPagina();
      const passo = tela.fixture.debugElement.query(By.directive(CronogramaPassoComponent));
      const releitura = passo.injector.get(ReleituraDosIdentificadores);
      const id = releitura.idDoAviso;
      releitura.pendente.set(escopo);
      tela.fixture.detectChanges();
      verificar(tela.pagina, id, true);
      releitura.pendente.set(null);
      tela.fixture.detectChanges();
      verificar(tela.pagina, id, false);
    },
  );
});
