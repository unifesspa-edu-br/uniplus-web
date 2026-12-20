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
  expansao.alternarBloco(0, 'recursos');
  tela.fixture.detectChanges();
  return { ...tela, pagina: tela.fixture.nativeElement as HTMLElement };
}

function grupos(pagina: HTMLElement): Element[] {
  const parametros = pagina.querySelectorAll('sel-parametros-do-recurso');
  expect(parametros).toHaveLength(2);
  return [...parametros].flatMap((elemento) => {
    const prazos = elemento.querySelectorAll('sel-prazo-do-recurso fieldset');
    const instancia = elemento.querySelectorAll(':scope > div > fieldset[role="radiogroup"]');
    const formulario = elemento.querySelectorAll(':scope > div > div > select');
    const escolhas = elemento.querySelectorAll('ui-escolha-com-explicacao fieldset');
    expect(prazos).toHaveLength(2);
    expect(instancia).toHaveLength(1);
    expect(formulario).toHaveLength(1);
    expect(escolhas).toHaveLength(3);
    return [...prazos, ...instancia, ...formulario, ...escolhas];
  });
}

function verificarBotoes(pagina: HTMLElement, id: string, presente: boolean): void {
  const botoes = [...pagina.querySelectorAll('sel-prazo-do-recurso button')].filter(
    (botao) => botao.textContent?.trim() === 'Retirar o prazo da 2ª instância',
  );
  expect(botoes).toHaveLength(2);
  for (const botao of botoes) {
    const descricao = (botao.getAttribute('aria-describedby') ?? '').split(/\s+/);
    expect(descricao.includes(id)).toBe(presente);
    if (presente) expect(descricao[0]).toBe(id);
    expect(botao.getAttribute('aria-disabled')).toBe(presente ? 'true' : null);
  }
}

function verificar(pagina: HTMLElement, id: string, presente: boolean): void {
  const regiaoPermanente = id === IDS_DO_MOTIVO_DA_EDICAO.leituraPendente;
  expect(pagina.querySelectorAll(`[id="${id}"]`)).toHaveLength(
    presente || regiaoPermanente ? 1 : 0,
  );
  expect(idsRepetidos(pagina)).toEqual([]);
  verificarBotoes(pagina, id, presente);
  if (presente === false)
    expect(pagina.querySelectorAll(`[aria-describedby~="${id}"]`)).toHaveLength(0);
  for (const grupo of grupos(pagina)) {
    expect((grupo.getAttribute('aria-describedby') ?? '').split(/\s+/).includes(id)).toBe(presente);
    if (presente) expect(grupo.getAttribute('aria-describedby')?.split(/\s+/)[0]).toBe(id);
  }
}

describe('Aviso da página nas bancas da fase e da etapa', () => {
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
});
