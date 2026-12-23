import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { naOrdemDaVersaoPublicada } from './na-ordem-da-versao-publicada';

function configuracao(ofertas: readonly string[], deficiencias: readonly string[], vagas = 1) {
  return {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    distribuicaoVagas: ofertas.map((ofertaCursoCodigo) => ({
      ofertaCursoCodigo,
      vagasOfertadasBase: vagas,
    })),
    atendimento: {
      tiposDeficiencia: deficiencias.map((tipoDeficienciaCodigo) => ({ tipoDeficienciaCodigo })),
    },
  } satisfies DocumentoDaConfiguracao;
}

describe('Ordem da versão publicada', () => {
  it('alinha as duas listas e conserva os valores do arquivo', () => {
    const publicado = configuracao(['A', 'B', 'C'], ['VISUAL', 'FISICA']);
    const arquivo = configuracao(['C', 'A', 'B'], ['FISICA', 'VISUAL'], 40);
    expect(naOrdemDaVersaoPublicada(publicado, arquivo)).toEqual(
      configuracao(['A', 'B', 'C'], ['VISUAL', 'FISICA'], 40),
    );
    expect(arquivo).toEqual(configuracao(['C', 'A', 'B'], ['FISICA', 'VISUAL'], 40));
  });

  it.each([
    ['código a mais', ['C', 'A', 'B']],
    ['código a menos', ['B']],
    ['código diferente', ['C', 'A']],
    ['código repetido', ['B', 'B']],
  ])('não toca na lista com %s', (_caso, codigos) => {
    const publicado = configuracao(['A', 'B'], ['A', 'B']);
    const arquivo = configuracao(codigos, codigos);
    expect(naOrdemDaVersaoPublicada(publicado, arquivo)).toEqual(configuracao(codigos, codigos));
  });

  it('não reordena quando o repetido está na versão publicada', () => {
    const publicado = configuracao(['A', 'B', 'A'], []);
    const arquivo = configuracao(['B', 'A'], []);
    expect(naOrdemDaVersaoPublicada(publicado, arquivo)).toEqual(arquivo);
  });

  it('não cria as listas que o arquivo não traz', () => {
    const arquivo: DocumentoDaConfiguracao = {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      atendimento: {},
    };
    expect(naOrdemDaVersaoPublicada(configuracao(['A'], ['B']), arquivo)).toBe(arquivo);
  });

  it('mantém a ordem das demais listas do arquivo', () => {
    const etapas = [{ chave: 'segunda' }, { chave: 'primeira' }];
    const publicado = { ...configuracao(['A'], []), etapas: [...etapas].reverse() };
    const alinhado = naOrdemDaVersaoPublicada(publicado, { ...configuracao(['A'], []), etapas });
    expect(alinhado.etapas).toEqual(etapas);
  });
});
