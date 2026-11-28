import { describe, expect, it } from 'vitest';
import {
  rotuloSimuladoDoTipoDeCampo,
  TIPOS_DE_CAMPO_SIMULADOS,
} from './tipos-de-campo-simulados.testing';

async function codigosDoContrato(): Promise<readonly string[]> {
  const { default: contrato } = await import(
    '@uniplus/shared-data/openapi/configuracao.openapi.json'
  );
  return contrato.components.schemas.TipoDeCampoCodigo.enum;
}

describe('tipos de campo simulados', () => {
  it('trazem os mesmos códigos, na mesma ordem, do tipo de campo do contrato', async () => {
    expect(TIPOS_DE_CAMPO_SIMULADOS.map((tipo) => tipo.codigo)).toEqual(await codigosDoContrato());
  });

  it('têm um rótulo simulado para o código de cada tipo do contrato', async () => {
    const rotulos = (await codigosDoContrato()).map((c) => rotuloSimuladoDoTipoDeCampo(c));

    expect(rotulos).toEqual(TIPOS_DE_CAMPO_SIMULADOS.map((tipo) => tipo.rotulo));
  });
});
