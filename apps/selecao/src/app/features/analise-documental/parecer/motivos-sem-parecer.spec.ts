import { SituacaoDoCadastroCodigo, type CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ParecerNaTela, cadastroAberto } from './parecer.testing';

const GENERICO = 'Não é possível registrar o parecer deste cadastro agora.';
const DA_VOTACAO =
  'Esta banca decide por votação. O voto e o parecer ficam na página da votação deste cadastro.';

function impedimento(codigo: string, mensagem: string, itemId?: string) {
  return { codigo: `uniplus.selecao.${codigo}`, mensagem, itemId };
}

/** Com outra pessoa e sem formulário: o que sobra na área do parecer são os motivos. */
function semParecer(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({
    atribuidaAMim: false,
    situacao: SituacaoDoCadastroCodigo.EM_ANALISE,
    podeRegistrarParecer: false,
    ...parcial,
  });
}

describe('o cadastro aberto sem o formulário do parecer', () => {
  let tela: ParecerNaTela;

  beforeEach(() => (tela = new ParecerNaTela()));
  afterEach(() => tela.desmontar());

  it.each([
    ['avaliacao.nao_atribuida_a_voce', 'O cadastro está com outra pessoa.'],
    ['avaliacao.resultado_publicado', 'O resultado foi publicado.'],
    ['avaliacao.sem_envio', 'A pessoa candidata não enviou os documentos.'],
    ['avaliacao.sem_item_a_decidir', 'Não há documento a decidir.'],
    ['ato_da_banca.configuracao_mudou', 'A configuração da banca mudou.'],
    ['codigo.que_a_tela_nao_conhece', 'Outro motivo, escrito pela API.'],
  ])('mostra o motivo %s com o texto da API', async (codigo, mensagem) => {
    await tela.abrir(semParecer({ impedimentosDoParecer: [impedimento(codigo, mensagem)] }));

    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(mensagem);
    expect(tela.titulos('h2')).toContain('Parecer');
    expect(tela.todos('sel-formulario-do-parecer')).toHaveLength(0);
  });

  it('mostra todos os motivos, com o documento de que cada um trata, e os anuncia', async () => {
    const impedimentos = [
      impedimento('parecer_da_banca.item_sem_acesso', 'Sem acesso ao documento.', 'i1'),
      impedimento('ato_da_banca.configuracao_mudou', 'A configuração mudou.'),
      impedimento('ato_da_banca.configuracao_mudou', 'O motivo deixou de valer.'),
    ];
    await tela.abrir(semParecer({ impedimentosDoParecer: impedimentos }));

    const esperados = [
      'Comprovante de renda: Sem acesso ao documento.',
      'A configuração mudou.',
      'O motivo deixou de valer.',
    ];
    const paragrafos = tela.titulos('sel-motivos-sem-parecer p');
    expect(paragrafos).toEqual(esperados);
    expect(tela.um('ui-regiao-de-aviso').textContent).toContain(esperados.join(' '));
  });

  it('sem motivo da API, diz que não é possível registrar agora', async () => {
    await tela.abrir(semParecer({ impedimentosDoParecer: [] }));

    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(GENERICO);
  });

  it('com o parecer liberado mas sem formulário, também diz por quê', async () => {
    await tela.abrir(semParecer({ podeRegistrarParecer: true, impedimentosDoParecer: [] }));

    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(GENERICO);
  });

  it('na banca de votação, leva à votação do cadastro e não oferece assumir', async () => {
    await tela.abrir(
      semParecer({
        situacao: SituacaoDoCadastroCodigo.DISPONIVEL,
        impedimentosDoParecer: undefined,
      }),
    );

    expect(tela.um('sel-motivos-sem-parecer').textContent).toContain(DA_VOTACAO);
    expect(tela.um('sel-motivos-sem-parecer a').getAttribute('href')).toBe(
      '/processo-seletivo/p/fases/f/etapas/e/bancas/b/votacao/a1',
    );
    expect(tela.todos('sel-assumir-cadastro button')).toHaveLength(0);
    tela.http.expectNone((pedido) => pedido.url.endsWith('resumo-das-avaliacoes'));
  });

  it('com o formulário na tela, não há motivo a mostrar nem a anunciar', async () => {
    await tela.abrir();

    expect(tela.todos('sel-motivos-sem-parecer')).toHaveLength(0);
    expect(tela.um('ui-regiao-de-aviso').textContent?.trim()).toBe('');
  });

  it('não tem violação de estrutura nem de nomes', async () => {
    const motivos = [impedimento('avaliacao.sem_envio', 'Sem documentos enviados.')];
    await tela.abrir(semParecer({ impedimentosDoParecer: motivos }));

    const resultado = await axe.run(tela.elemento, {
      rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    });

    expect(resultado.violations).toEqual([]);
  });
});
