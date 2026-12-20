import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { preparar } from './prova-presencial.testing';
import axe from 'axe-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { configurarPagina } from '../../../processo-seletivo.page.testing';

function prepararEstado(salvando: boolean) {
  const montagem = preparar(true);
  const seletor = `[aria-describedby~="${IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento}"]`;
  expect(montagem.passo.querySelector(seletor)).not.toBeNull();
  if (!salvando) {
    montagem.store.salvando.set(false);
    montagem.fixture.detectChanges();
    expect(montagem.passo.querySelector(seletor)).toBeNull();
  }
  return montagem;
}

describe('Acessibilidade da prova presencial', () => {
  beforeEach(configurarPagina);
  it.each([
    ['livre', false],
    ['salvando', true],
  ])('mantém botões no Tab e não tem violações no estado %s', async (_estado, salvando) => {
    const { pagina, passo } = prepararEstado(salvando);
    document.body.append(pagina);
    const resultado = await axe.run(passo, { rules: { region: { enabled: false } } });
    const botoes = [...passo.querySelectorAll('button')];
    pagina.remove();
    expect(resultado.violations).toEqual([]);
    expect(botoes.length).toBeGreaterThan(0);
    expect(botoes.every((botao) => !botao.disabled && botao.tabIndex >= 0)).toBe(true);
  });
});
