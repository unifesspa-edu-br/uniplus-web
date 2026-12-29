import { TipoDeOcorrenciaDoLoteCodigo } from '@uniplus/shared-data/selecao';
import type {
  AusenteDoLoteDto,
  LoteDeNotasDoEnemDto,
  OcorrenciaDoLoteDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { agruparOcorrencias, fraseDosCpfsAtualizados, listaDeLinhas } from './resultado-do-lote';

function ocorrencia(
  tipo: string,
  numeroDeInscricao: string | null,
  linhas: number[] | null = null,
  extra: Partial<OcorrenciaDoLoteDto> = {},
): OcorrenciaDoLoteDto {
  return {
    tipo: { codigo: tipo as OcorrenciaDoLoteDto['tipo']['codigo'], rotulo: tipo },
    inscricaoId: null,
    numeroDeInscricao,
    numerosDasLinhas: linhas,
    nomeDoCandidato: null,
    cpfMascarado: null,
    sexo: null,
    ofertas: null,
    ...extra,
  };
}

function lote(ocorrencias: OcorrenciaDoLoteDto[]): LoteDeNotasDoEnemDto {
  return { ocorrencias, ausentes: null } as unknown as LoteDeNotasDoEnemDto;
}

function ausente(
  numeroDeInscricao: string | null,
  areas: string[],
  extra: Partial<AusenteDoLoteDto> = {},
): AusenteDoLoteDto {
  return {
    inscricaoId: '01960000-0000-7000-0000-0000000005f0',
    numeroDeInscricao,
    nomeDoCandidato: null,
    cpfMascarado: null,
    areas,
    ofertas: null,
    ...extra,
  };
}

describe('agruparOcorrencias', () => {
  it('devolve só os grupos com itens, na ordem linha sem inscrito e conflito', () => {
    const grupos = agruparOcorrencias(
      lote([
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-1', [3, 9]),
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, null, [14]),
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-10'),
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-2'),
      ]),
    );

    expect(grupos.map((g) => g.tipo)).toEqual(['linhaSemInscrito', 'conflito']);
    expect(grupos[1].itens.map((i) => i.inscricao)).toEqual(['INS-1', 'INS-2', 'INS-10']);
  });

  it('a linha sem inscrito vira um item por linha, em ordem, com nome, sexo por extenso e CPF', () => {
    const grupos = agruparOcorrencias(
      lote([
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, null, [30, 4], {
          nomeDoCandidato: 'Fernanda Laura Nicole Drumond',
          sexo: 'F',
          cpfMascarado: '***.836.371-**',
        }),
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, null, [12], { sexo: 'M' }),
      ]),
    );

    const itens = grupos[0].itens;
    expect(itens.map((i) => i.linhas)).toEqual([[4], [12], [30]]);
    expect(itens[0]).toMatchObject({
      candidato: 'Fernanda Laura Nicole Drumond',
      sexo: 'Feminino',
      cpf: '***.836.371-**',
    });
    expect(itens[1]).toMatchObject({ candidato: null, sexo: 'Masculino' });
  });

  it('o sexo que a tela não conhece aparece como veio, e a ausência fica nula', () => {
    const [grupo] = agruparOcorrencias(
      lote([
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, null, [1], { sexo: 'X' }),
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.LINHA_SEM_INSCRITO, null, [2]),
      ]),
    );

    expect(grupo.itens.map((i) => i.sexo)).toEqual(['X', null]);
  });

  it('o conflito traz o inscrito e as linhas em conflito', () => {
    const [grupo] = agruparOcorrencias(
      lote([ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-1', [9, 3])]),
    );

    expect(grupo.itens[0]).toMatchObject({ inscricao: 'INS-1', linhas: [3, 9] });
    expect(grupo.texto).toContain(
      'até a banca de importação das notas do ENEM decidir qual linha vale em cada curso.',
    );
  });

  it('um tipo desconhecido cai em outras ocorrências, com o tipo como veio', () => {
    const [grupo] = agruparOcorrencias(lote([ocorrencia('TIPO_NOVO', 'INS-1', [5])]));

    expect(grupo.tipo).toBe('outras');
    expect(grupo.itens[0]).toMatchObject({
      candidato: 'TIPO_NOVO',
      inscricao: 'INS-1',
      linhas: [5],
    });
  });

  it('quem faltou a alguma prova aparece com as áreas em nome curto e a desconhecida como veio', () => {
    const grupos = agruparOcorrencias({
      ocorrencias: null,
      ausentes: [ausente('INS-2', ['CIENCIAS_DA_NATUREZA', 'REDACAO', 'AREA_NOVA'])],
    } as unknown as LoteDeNotasDoEnemDto);

    expect(grupos.map((g) => g.rotulo)).toEqual(['Faltaram à prova de alguma área']);
    expect(grupos[0].itens[0].areas).toEqual(['Natureza', 'Redação', 'AREA_NOVA']);
  });

  it('o inscrito sem número de inscrição vai para o fim da ordenação', () => {
    const [grupo] = agruparOcorrencias({
      ocorrencias: null,
      ausentes: [ausente(null, ['LINGUAGENS']), ausente('INS-10', []), ausente('INS-2', [])],
    } as unknown as LoteDeNotasDoEnemDto);

    expect(grupo.itens.map((i) => i.inscricao)).toEqual(['INS-2', 'INS-10', null]);
  });

  it('os cursos seguem a ordem da opção, mesmo chegando invertidos', () => {
    const [grupo] = agruparOcorrencias(
      lote([
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-1', null, {
          ofertas: [
            { id: '01a188d4-0000-4000-8000-000000000002', nome: 'Medicina — Marabá', ordem: 2 },
            { id: '01a188d4-0000-4000-8000-000000000001', nome: 'Medicina — Xinguara', ordem: 1 },
          ],
        }),
      ]),
    );

    expect(grupo.itens[0].cursos).toEqual(['Medicina — Xinguara', 'Medicina — Marabá']);
  });

  it('a oferta sem nome aparece como não identificada, sem perder a posição', () => {
    const [grupo] = agruparOcorrencias(
      lote([
        ocorrencia(TipoDeOcorrenciaDoLoteCodigo.CONFLITO, 'INS-1', null, {
          ofertas: [
            { id: '01a188d4-0000-4000-8000-000000000001', nome: 'Medicina — Xinguara', ordem: 1 },
            { id: '01a188d4-0000-4000-8000-000000000002', nome: null, ordem: 2 },
          ],
        }),
      ]),
    );

    expect(grupo.itens[0].cursos).toEqual(['Medicina — Xinguara', 'Oferta não identificada']);
  });

  it('sem ocorrências não há grupos', () => {
    expect(agruparOcorrencias({ ocorrencias: null } as unknown as LoteDeNotasDoEnemDto)).toEqual(
      [],
    );
  });
});

describe('fraseDosCpfsAtualizados', () => {
  it('formata o total e faz a concordância', () => {
    expect(fraseDosCpfsAtualizados(1)).toBe('1 CPF atualizado.');
    expect(fraseDosCpfsAtualizados(1230)).toBe('1.230 CPFs atualizados.');
    expect(fraseDosCpfsAtualizados(0)).toBe('0 CPFs atualizados.');
  });
});

describe('listaDeLinhas', () => {
  it('reúne três ou mais seguidas em intervalo e liga a última com "e"', () => {
    expect(listaDeLinhas([10, 13, 16, 17, 18, 19, 22])).toBe('10, 13, 16–19 e 22');
  });

  it('mantém separadas duas seguidas', () => {
    expect(listaDeLinhas([4, 5])).toBe('4 e 5');
  });

  it('uma única linha sai sem conectivo', () => {
    expect(listaDeLinhas([14])).toBe('14');
  });
});
