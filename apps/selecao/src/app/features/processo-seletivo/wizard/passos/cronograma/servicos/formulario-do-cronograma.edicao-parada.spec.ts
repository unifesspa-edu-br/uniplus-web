import { primeiroMotivoAtivo } from '../../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO, ID_RESULTADO } from '../cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from '../cronograma-passo.testing';

describe('Formulário do cronograma com edição parada', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function prepararCronograma(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO', 'AVALIACAO']);
    tela.cronograma.formulario.controls.faseAAcrescentar.setValue(ID_RESULTADO);
  }

  function estado() {
    return {
      fases: tela.cronograma.fases.getRawValue(),
      etapas: tela.cronograma.etapas.getRawValue(),
      faseAAcrescentar: tela.cronograma.formulario.controls.faseAAcrescentar.value,
    };
  }

  it('mostra o motivo somente enquanto a edição está parada', () => {
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    const idDoMotivo = Reflect.get(tela.cronograma, 'idDoMotivo') as
      | (() => string | null)
      | undefined;
    expect(idDoMotivo?.()).toBeNull();
    tela.store.salvando.set(true);
    expect(idDoMotivo?.()).toBe('motivo-da-acao-em-andamento');
  });

  it('acompanha a edição e lê o motivo atual', () => {
    const razao = tela.cronograma.razaoDeEdicaoParada;
    expect(razao.ativa()).toBe(!tela.cronograma.edicaoLiberada());
    expect(primeiroMotivoAtivo([razao])).toBeNull();
    tela.motivoAtual.set('primeiro-motivo');
    tela.store.salvando.set(true);
    expect(razao.ativa()).toBe(!tela.cronograma.edicaoLiberada());
    expect(primeiroMotivoAtivo([razao])).toBe('primeiro-motivo');
    tela.motivoAtual.set('outro-motivo');
    expect(primeiroMotivoAtivo([razao])).toBe('outro-motivo');
    tela.store.salvando.set(false);
    expect(razao.ativa()).toBe(!tela.cronograma.edicaoLiberada());
    expect(primeiroMotivoAtivo([razao])).toBeNull();
  });

  it.each([
    ['não acrescenta fase', () => tela.cronograma.acrescentarFase()],
    ['não acrescenta etapa', () => tela.cronograma.acrescentarEtapa()],
    ['não remove etapa', () => tela.cronograma.removerEtapa(0)],
    ['não remove todas as etapas', () => tela.cronograma.removerTodasAsEtapas()],
    ['não move etapa', () => tela.cronograma.moverEtapa(0, 1)],
    ['não remove fase', () => tela.cronograma.removerFase(0)],
  ])('%s quando a edição está parada', (_nome, acao) => {
    prepararCronograma();
    tela.store.salvando.set(true);
    expect(tela.cronograma.edicaoLiberada()).toBe(false);
    const antes = estado();
    acao();
    expect(estado()).toEqual(antes);
  });

  it.each([
    ['não move fase quando a edição está parada', true],
    ['move fase quando a edição está liberada', false],
  ])('%s', (_nome, parada) => {
    tela.comFases(ID_AVALIACAO, ID_RESULTADO);
    tela.store.salvando.set(parada);
    const fases = tela.cronograma.fases.controls.slice();
    tela.cronograma.moverFase(0, 1);
    expect(tela.cronograma.fases.controls).toEqual(parada ? fases : [fases[1], fases[0]]);
  });

  it('acrescenta etapa quando a edição está liberada', () => {
    prepararCronograma();
    expect(tela.cronograma.edicaoLiberada()).toBe(true);
    tela.cronograma.acrescentarEtapa();
    expect(tela.cronograma.etapas.length).toBe(3);
  });

  it('move etapa quando a edição está liberada', () => {
    prepararCronograma();
    expect(tela.cronograma.edicaoLiberada()).toBe(true);
    const primeira = tela.cronograma.etapas.at(0);
    tela.cronograma.moverEtapa(0, 1);
    expect(tela.cronograma.etapas.at(1)).toBe(primeira);
  });

  it('remove etapa quando a edição está liberada', () => {
    prepararCronograma();
    expect(tela.cronograma.edicaoLiberada()).toBe(true);
    const segunda = tela.cronograma.etapas.at(1);
    tela.cronograma.removerEtapa(0);
    expect(tela.cronograma.etapas.length).toBe(1);
    expect(tela.cronograma.etapas.at(0)).toBe(segunda);
  });
});
