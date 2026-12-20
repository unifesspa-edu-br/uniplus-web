import axe from 'axe-core';
import { describe, expect, it, vi } from 'vitest';
import { escolher, concluirResposta, montar } from './importacao-de-documento.testing';

vi.mock('./leitura-do-documento-escolhido', () => ({ lerDocumentoEscolhido: vi.fn() }));

async function iniciarEnvio() {
  const { fixture, http } = montar();
  escolher(fixture);
  await fixture.whenStable();
  fixture.detectChanges();
  const pedido = http.expectOne('http://localhost/api/selecao/rascunhos-de-processos-seletivos');
  return { fixture, pedido };
}
describe('acessibilidade da importação', () => {
  it.each(['enviando', 'sem resposta'])('não apresenta violações: %s', async (estado) => {
    const { fixture, pedido } = await iniciarEnvio();
    if (estado === 'sem resposta') {
      pedido.error(new ProgressEvent('error'));
      await concluirResposta(fixture);
      expect(fixture.nativeElement.textContent).toContain('Tentar de novo');
    }
    expect(
      (await axe.run(fixture.nativeElement, { rules: { region: { enabled: false } } })).violations,
    ).toEqual([]);
  });
});
