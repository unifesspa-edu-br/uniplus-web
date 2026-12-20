import { describe, expect, it } from 'vitest';
import type { RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { CatalogoDeRegras } from './catalogos/catalogo-de-regras.service';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

const REGRA: RegraCatalogoDto = {
  codigo: 'PRAZO',
  versao: 'v1',
  tipo: { codigo: 'REGRA_PRAZO_RECURSO' as RegraCatalogoDto['tipo']['codigo'], rotulo: 'Prazo' },
  declaracaoDaRegra: {},
  invariantes: {},
  baseLegal: '',
  modalidadesAdmitidas: null,
  ramoDaDistribuicao: null,
  hash: 'h'.repeat(64),
};

describe('Motivo dos recursos da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrir(comRegra = true, duasEtapas = false): void {
    tela.elementoDaTela.injector.get(CatalogoDeRegras).regrasRecurso.set(comRegra ? [REGRA] : []);
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(duasEtapas ? ['AVALIACAO', 'AVALIACAO'] : ['AVALIACAO']);
    tela.expansao.alternarFase(0);
    for (let indice = 0; indice < (duasEtapas ? 2 : 1); indice++) {
      tela.expansao.alternarEtapa(indice);
      tela.expansao.alternarBloco(indice, 'recursos');
    }
    tela.detectar();
  }

  function botao(texto: string): HTMLButtonElement {
    const encontrado = [...tela.nativo.querySelectorAll('button')].find(
      (item) => item.textContent?.trim() === texto,
    );
    if (!encontrado) throw new Error(`Botão ausente: ${texto}`);
    return encontrado;
  }

  it('descreve os controles e recusa os cliques com edição parada', () => {
    abrir();
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.acrescentarRecursoNaEtapa(etapa);
    tela.detectar();
    const select = tela.nativo.querySelector<HTMLSelectElement>('#cr-rec-ato-0-0');
    if (!select) throw new Error('Select ausente');
    const descricaoAnterior = select.getAttribute('aria-describedby');
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.store.salvando.set(true);
    tela.detectar();
    for (const nome of ['Acrescentar recurso', 'Remover recurso']) {
      const controle = botao(nome);
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.disabled).toBe(false);
      expect(controle.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
      controle.click();
      expect(etapa.controls.recursos.value).toHaveLength(1);
    }
    expect(select.disabled).toBe(true);
    expect(select.getAttribute('aria-describedby')).toBe(descricaoAnterior);
    const grupo = select.closest('sel-configuracao-do-recurso-da-etapa');
    expect(grupo?.getAttribute('role')).toBe('group');
    expect(grupo?.getAttribute('aria-label')).toBe('Recurso 1 da etapa');
    expect(grupo?.getAttribute('aria-describedby')).toBe('motivo-da-acao-em-andamento');
  });

  it('explica a falta de regra carregada e recusa o clique', () => {
    abrir(false);
    const controle = botao('Acrescentar recurso');
    expect(controle.getAttribute('aria-disabled')).toBe('true');
    expect(controle.disabled).toBe(false);
    const id = controle.getAttribute('aria-describedby');
    expect(id).toBe('cr-recurso-sem-regra-0');
    expect(tela.nativo.querySelector(`#${id}`)?.textContent?.trim()).toBe(
      'Não há regra de prazo de recurso cadastrada no catálogo, então não é possível acrescentar recurso.',
    );
    controle.click();
    expect(tela.cronograma.etapas.at(0).controls.recursos.value).toHaveLength(0);
  });

  it('acrescenta e remove com edição liberada e regra', () => {
    abrir();
    const etapa = tela.cronograma.etapas.at(0);
    const acrescentar = botao('Acrescentar recurso');
    expect(acrescentar.getAttribute('aria-disabled')).toBeNull();
    acrescentar.click();
    tela.detectar();
    expect(etapa.controls.recursos.value).toHaveLength(1);
    const remover = botao('Remover recurso');
    expect(remover.getAttribute('aria-disabled')).toBeNull();
    remover.click();
    expect(etapa.controls.recursos.value).toHaveLength(0);
  });

  it('usa ids únicos entre etapas e recursos', () => {
    abrir(true, true);
    for (const etapa of tela.cronograma.etapas.controls)
      tela.edicao.acrescentarRecursoNaEtapa(etapa);
    tela.detectar();
    const blocos = [0, 1].map((indice) => {
      const bloco = tela.nativo.querySelector(`#cr-etapa-recursos-${indice}`);
      if (!bloco) throw new Error('Bloco ausente');
      return bloco;
    });
    expect(blocos.every(Boolean)).toBe(true);
    const ids = blocos.flatMap((bloco) =>
      [...bloco.querySelectorAll('[id]')].map((item) => item.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });
});
