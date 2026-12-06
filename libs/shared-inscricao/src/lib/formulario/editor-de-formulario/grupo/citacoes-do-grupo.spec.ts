import { describe, expect, it } from 'vitest';
import {
  CenarioDoEditorDeFormulario,
  conteudo,
  FAMILIA,
  item,
} from '../editor-de-formulario.testing';
import { idade, maioridade, membro, nascimento } from '../modelo/conteudos-de-exemplo.testing';

function configurarCatalogoComCalculos(cenario: CenarioDoEditorDeFormulario): void {
  cenario.entrada('catalogo', [nascimento, membro('OUTRO'), idade, maioridade]);
  cenario.entrada('pontosConhecidos', new Set(['INSCRICAO']));
}

function configurarGrupoComData(cenario: CenarioDoEditorDeFormulario): void {
  cenario.entrada('conteudo', {
    ...conteudo,
    grupos: [
      {
        ...FAMILIA,
        subitens: [
          item('DATA_NASCIMENTO_MEMBRO_FAMILIA', 0, {
            paginaCodigo: null,
            apresentacao: { tipoDeCampo: 'DATA' },
          }),
          item('OUTRO', 1, {
            paginaCodigo: null,
            regras: {
              exibicao: [
                [{ dado: 'DATA_NASCIMENTO_MEMBRO_FAMILIA', operador: 'IGUAL', valor: true }],
              ],
            },
          }),
        ],
      },
    ],
  });
}

function opcoesDisponiveisDoCampo(cenario: CenarioDoEditorDeFormulario): string[] {
  const campo = cenario.tela
    .querySelector('#f-grupo-FAMILIA-campo-OUTRO-titulo')
    ?.closest('article');
  const selecao = campo?.querySelector('select[id$="exibicao-0-dado"]') as HTMLSelectElement;
  return [...selecao.options].filter((opcao) => !opcao.disabled).map((opcao) => opcao.value);
}

function cenarioComGrupoComData(): CenarioDoEditorDeFormulario {
  const cenario = CenarioDoEditorDeFormulario.preparar();
  cenario.montar();
  configurarCatalogoComCalculos(cenario);
  configurarGrupoComData(cenario);
  return cenario;
}

describe('condições dos campos do grupo no editor', () => {
  it('oferece os cálculos após a data coletada no mesmo grupo', () => {
    const cenario = cenarioComGrupoComData();
    cenario.detectar();
    expect(opcoesDisponiveisDoCampo(cenario)).toEqual(
      expect.arrayContaining(['IDADE_MEMBRO_FAMILIA', 'MAIOR_IDADE_MEMBRO_FAMILIA']),
    );
  });

  it.each([
    ['incluído', new Set(['IDADE_MEMBRO_FAMILIA', 'MAIOR_IDADE_MEMBRO_FAMILIA']), true],
    ['não incluído', new Set(['MAIOR_IDADE_MEMBRO_FAMILIA']), false],
  ])(
    'respeita o dado %s no conjunto calculado pelo processo',
    (_descricao, calculados, oferecido) => {
      const cenario = cenarioComGrupoComData();
      cenario.entrada('dadosCalculadosPeloProcesso', calculados);
      cenario.detectar();
      expect(opcoesDisponiveisDoCampo(cenario).includes('IDADE_MEMBRO_FAMILIA')).toBe(oferecido);
    },
  );
});
