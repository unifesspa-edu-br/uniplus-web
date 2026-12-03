import { describe, expect, it } from 'vitest';

import { catalogoPorCodigo } from '../catalogos-por-codigo';
import { documentoSemNada } from '../exemplos.testing';
import { edicaoDoPasso, valoresDoFormulario } from './vagas.adaptador';

const catalogos = { ofertas: catalogoPorCodigo([]), modalidades: catalogoPorCodigo([]) };

describe('Pedido da lista de espera no documento', () => {
  it('lê e escreve a indicação e trata a ausência como falso', () => {
    const documento = documentoSemNada();
    const valores = valoresDoFormulario(documento, catalogos);
    expect(valores.indicaCursoDaListaDeEspera).toBe(false);
    const ligado = edicaoDoPasso({ ...valores, indicaCursoDaListaDeEspera: true })(documento);
    expect(ligado.opcoesDeCurso?.indicaCursoDaListaDeEspera).toBe(true);
    const lido = valoresDoFormulario(ligado, catalogos);
    expect(lido.indicaCursoDaListaDeEspera).toBe(true);
    const desligado = edicaoDoPasso({ ...lido, indicaCursoDaListaDeEspera: false })(ligado);
    expect(desligado.opcoesDeCurso).toHaveProperty('indicaCursoDaListaDeEspera', false);
  });
});
