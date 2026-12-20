import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  type CenarioDeRecusas,
  IDENTIFICADOR,
  LOCALIDADE,
  NOME,
  ORIGEM,
  UNIDADE,
  montarCenarioDeRecusas,
} from './identificacao-recusas.testing';

describe('IdentificacaoPassoComponent: ids que descrevem os campos', () => {
  let cenario: CenarioDeRecusas;

  beforeEach(async () => {
    cenario = await montarCenarioDeRecusas();
  });

  afterEach(() => cenario.controller.verify());

  function descritoPor(id: string): string | null {
    const campo = cenario.host.querySelector(`#${id}`);
    expect(campo).not.toBeNull();
    return campo?.getAttribute('aria-describedby') ?? null;
  }

  it('descreve cada campo só pela dica dele, e o nome por nada, enquanto não há recusa', () => {
    expect(descritoPor('f-nome')).toBeNull();
    expect(descritoPor('f-unidade')).toBe('f-unidade-hint');
    expect(descritoPor('f-origem')).toBe('f-origem-hint');
    expect(descritoPor('f-identificador')).toBe('f-identificador-hint');
    expect(descritoPor('f-localidade')).toBe('f-localidade-hint');
  });

  it('descreve cada campo recusado primeiro pela recusa e depois pela dica, se ele tem dica', async () => {
    await cenario.criarRecusado(422, [NOME, UNIDADE, ORIGEM, IDENTIFICADOR, LOCALIDADE]);

    expect(descritoPor('f-nome')).toBe('f-nome-erro');
    expect(descritoPor('f-unidade')).toBe('f-unidade-erro f-unidade-hint');
    expect(descritoPor('f-origem')).toBe('f-origem-erro f-origem-hint');
    expect(descritoPor('f-identificador')).toBe('f-identificador-erro f-identificador-hint');
    expect(descritoPor('f-localidade')).toBe('f-localidade-erro f-localidade-hint');
  });
});
