import { describe, expect, it } from 'vitest';
import { distribuirCausas } from './causas-distribuidas';

const CAMPOS_DA_TELA: ReadonlyMap<string, string> = new Map([
  ['nome', 'nome'],
  ['itens[1].id', '1'],
]);

const campoDaTela = (campo: string): string | null => CAMPOS_DA_TELA.get(campo) ?? null;

describe('distribuirCausas', () => {
  it('leva cada causa ao seu campo, inclusive a indexada, e o resto à mensagem geral', () => {
    const { porCampo, gerais } = distribuirCausas(
      [
        { field: 'nome', code: 'A', message: 'Informe o nome.' },
        { field: 'itens[1].id', code: 'B', message: 'Informe o item.' },
        { field: 'desconhecido', code: 'C', message: 'Campo sem controle.' },
        { code: 'D', message: 'Sem campo.' },
      ],
      campoDaTela,
    );

    expect(porCampo.get('nome')?.map((c) => c.message)).toEqual(['Informe o nome.']);
    expect(porCampo.get('1')?.map((c) => c.message)).toEqual(['Informe o item.']);
    expect(gerais.map((c) => c.message)).toEqual(['Campo sem controle.', 'Sem campo.']);
  });

  it('mantém todas as causas do mesmo campo, na ordem recebida', () => {
    const { porCampo } = distribuirCausas(
      [
        { field: 'nome', code: 'A', message: 'Primeira.' },
        { field: 'nome', code: 'B', message: 'Segunda.' },
      ],
      campoDaTela,
    );

    expect(porCampo.get('nome')?.map((c) => c.code)).toEqual(['A', 'B']);
  });

  it('a causa repetida no mesmo destino entra uma vez só', () => {
    const repetida = { code: 'D', message: 'Sem campo.' };
    const { gerais } = distribuirCausas([repetida, repetida], campoDaTela);

    expect(gerais).toEqual([repetida]);
  });

  it('o campo vazio e a lista ausente vão à mensagem geral ou a nada', () => {
    expect(
      distribuirCausas([{ field: '', code: 'R', message: 'Raiz.' }], campoDaTela).gerais,
    ).toHaveLength(1);
    expect(distribuirCausas(undefined, campoDaTela).gerais).toEqual([]);
  });
});
