import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CenarioDasPaginas, ENDERECO_DO_RECURSO, textoDe } from './recurso.page.testing';
import { comprovante, recusar } from './recurso.testing';

const versao = (numero: number | string) => `${ENDERECO_DO_RECURSO}/versoes/${numero}`;

describe('ComprovanteDoRecursoPage', () => {
  let cenario: CenarioDasPaginas;

  beforeEach(async () => {
    cenario = await CenarioDasPaginas.preparar();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cenario.api.verify();
    cenario.encerrar();
  });

  async function abrir(...dados: Parameters<typeof comprovante>): Promise<void> {
    await cenario.ir(versao(dados[0]));
    cenario.pedidoDoComprovante(dados[0]).flush(comprovante(...dados));
    await cenario.atualizar();
  }

  it('mostra tudo o que a versão registra e leva o foco ao título', async () => {
    await abrir(1);

    const texto = textoDe(cenario.tela);
    for (const esperado of [
      '2027000123',
      'Fernanda Laura Nicole Drumond',
      'Medicina 2027',
      'Classificação (Resultado Final)',
      'Peço a revisão da nota de redação.',
      'Declaração de veracidade',
      'a'.repeat(8),
      'Válida',
    ])
      expect(texto).toContain(esperado);
    expect(document.activeElement).toBe(cenario.tela.querySelector('h1'));
  });

  it('entrega a justificativa ao comprovante sem retirar as quebras de linha', async () => {
    const texto = 'Primeiro parágrafo.\n\nSegundo parágrafo.';
    const [secao] = comprovante(1).secoes;
    const itens = secao.itens.map((item) => ({ ...item, valor: texto }));

    await abrir(1, { secoes: [{ ...secao, itens }] });

    const valores = [...cenario.tela.querySelectorAll('.dado__valor')];
    expect(valores.map((valor) => valor.textContent?.trim())).toContain(texto);
  });

  it('aberto pelo endereço, não confirma envio algum', async () => {
    await abrir(1);

    expect(textoDe(cenario.tela)).not.toContain('Recurso recebido');
  });

  it('diz quando a versão foi substituída', async () => {
    await abrir(1, { vale: false });

    expect(textoDe(cenario.tela)).toContain('Esta versão foi substituída por outra mais recente.');
    expect(textoDe(cenario.tela)).toContain('Substituída');
  });

  it('imprime a página', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await abrir(1);

    await cenario.clicar('Imprimir comprovante');

    expect(imprimir).toHaveBeenCalledOnce();
  });

  it.each(['0', 'abc', '1.5'])(
    'o número %s não leva a comprovante, sem perguntar à API',
    async (n) => {
      await cenario.ir(versao(n));
      await cenario.atualizar();

      expect(textoDe(cenario.tela)).toContain('Não encontramos este comprovante.');
      expect(cenario.acao('Imprimir')).toBeUndefined();
    },
  );

  it('a versão que não existe aparece com o motivo da API', async () => {
    await cenario.ir(versao(9));
    recusar(cenario.pedidoDoComprovante(9), { status: 404, detail: 'Não há a versão 9.' });
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Não há a versão 9.');
    expect(cenario.acao('Tentar novamente')).toBeUndefined();
  });

  it('a falha passageira permite tentar de novo', async () => {
    await cenario.ir(versao(1));
    cenario.pedidoDoComprovante(1).error(new ProgressEvent('error'));
    await cenario.atualizar();
    await cenario.clicar('Tentar novamente');
    cenario.pedidoDoComprovante(1).flush(comprovante(1));
    await cenario.atualizar();

    expect(textoDe(cenario.tela)).toContain('Medicina 2027');
  });
});
