import { describe, expect, it } from 'vitest';
import {
  cursoPendente,
  fraseDoMotivo,
  linhaPreMarcada,
  opcoesDaEscolha,
} from './escolha-do-conflito';
import { umCurso } from './conflito-do-retorno.testing';

describe('escolha do conflito', () => {
  it('oferece somente linhas não eliminadas', () => {
    const curso = umCurso({
      valoresDasLinhas: [
        { numeroDaLinha: 13, valorNaPrecisao: 1, eliminada: true },
        { numeroDaLinha: 12, valorNaPrecisao: 712.4, eliminada: false },
      ],
    });
    expect(opcoesDaEscolha(curso)).toEqual([
      { valor: 12, rotulo: 'Linha 12 · média 712,4', descricao: 'Indicada pelo sistema' },
    ]);
  });
  it('descreve todos os motivos e usa o rótulo desconhecido', () => {
    const curso = umCurso();
    expect(fraseDoMotivo(curso)).toBe('Só uma linha tem nota neste curso.');
    expect(
      fraseDoMotivo({
        ...curso,
        motivo: { codigo: 'MAIOR_NOTA' as typeof curso.motivo.codigo, rotulo: '' },
      }),
    ).toContain('maior média');
    expect(
      fraseDoMotivo({
        ...curso,
        motivo: { codigo: 'DESEMPATE_POR_AREA' as typeof curso.motivo.codigo, rotulo: '' },
        areaQueDecidiu: 'CN',
      }),
    ).toContain('desempata');
    expect(
      fraseDoMotivo({
        ...curso,
        motivo: { codigo: 'EMPATE' as typeof curso.motivo.codigo, rotulo: '' },
      }),
    ).toContain('banca escolhe');
    expect(
      fraseDoMotivo({
        ...curso,
        motivo: { codigo: 'NENHUMA_LINHA_CONCORRE' as typeof curso.motivo.codigo, rotulo: '' },
      }),
    ).toContain('Nenhuma linha');
    expect(
      fraseDoMotivo({
        ...curso,
        motivo: { codigo: 'OUTRO' as typeof curso.motivo.codigo, rotulo: 'Outro' },
      }),
    ).toBe('Outro');
  });
  it('prefere decisão vigente escolhível, depois indicação', () => {
    const curso = umCurso({
      valoresDasLinhas: [
        { numeroDaLinha: 12, valorNaPrecisao: 1, eliminada: false },
        { numeroDaLinha: 13, valorNaPrecisao: 2, eliminada: false },
      ],
      decisaoVigente: {
        id: '1',
        numeroDaLinha: 13,
        decididoPorNome: null,
        decididoEm: '2027-01-01',
      },
    });
    expect(linhaPreMarcada(curso)).toBe(13);
    expect(linhaPreMarcada({ ...curso, valoresDasLinhas: [curso.valoresDasLinhas[0]] })).toBe(12);
    expect(linhaPreMarcada({ ...curso, valoresDasLinhas: [] })).toBeNull();
    expect(cursoPendente({ ...curso, decisaoVigente: null, valoresDasLinhas: [] })).toBe(false);
    expect(cursoPendente({ ...curso, decisaoVigente: null })).toBe(true);
  });
});
