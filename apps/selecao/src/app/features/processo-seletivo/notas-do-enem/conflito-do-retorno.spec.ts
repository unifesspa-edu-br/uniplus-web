import type { LinhaDoConflito } from './conflito-do-retorno';
import { describe, expect, it } from 'vitest';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import {
  areasQueDiferem,
  conflitosDoLote,
  cursosEmOrdem,
  decisaoPermitida,
  identificacaoDoCandidato,
  linhaEstaEliminada,
  linhasEscolhiveis,
  nomeDoCurso,
  pendentesDoLote,
  resumoDoNumeroDoEnem,
  resumoDosPendentes,
  situacaoDoConflito,
  valorDaLinhaNoCurso,
} from './conflito-do-retorno';
import { umConflito, umCurso, umaLinha } from './conflito-do-retorno.testing';

describe('regras do conflito', () => {
  it('descreve a situação e resume os pendentes', () => {
    expect(situacaoDoConflito(umConflito())).toBe('Pendente de decisão');
    expect(
      situacaoDoConflito(
        umConflito({ situacao: { vigente: true, pendente: false, editavel: false } }),
      ),
    ).toBe('Decidido');
    expect(
      situacaoDoConflito(
        umConflito({ situacao: { vigente: false, pendente: true, editavel: false } }),
      ),
    ).toBe('Importação que já não vale');
    expect(resumoDosPendentes(0, 1)).toBe('Nenhum conflito pendente de 1.');
    expect(resumoDosPendentes(1, 1)).toBe('1 conflito pendente de 1.');
    expect(resumoDosPendentes(1234, 2000)).toBe('1.234 conflitos pendentes de 2.000.');
  });
  it('ordena pendentes e inscrições e conta pendentes', () => {
    const primeiro = umConflito();
    const ultimo = umConflito({
      candidato: { ...primeiro.candidato, numeroDeInscricao: null },
      situacao: { ...primeiro.situacao, pendente: false },
    });
    expect(
      conflitosDoLote([ultimo, primeiro, umConflito({ loteId: 'outro' })], primeiro.loteId),
    ).toEqual([primeiro, ultimo]);
    expect(pendentesDoLote([primeiro, ultimo])).toBe(1);
  });
  it('ordena cursos e identifica oferta sem nome', () => {
    const curso = umCurso({ oferta: { id: '1', nome: null, ordem: 2 } });
    expect(cursosEmOrdem(umConflito({ cursos: [curso, umCurso()] }))[1]).toBe(curso);
    expect(nomeDoCurso(curso)).toBeTruthy();
  });
  it('exige capacidade, edição e linha escolhível', () => {
    const curso = umCurso({
      valoresDasLinhas: [{ numeroDaLinha: 12, valorNaPrecisao: 1, eliminada: true }],
    });
    const capacidades = { ...SEM_CAPACIDADES, resolverConflitoDoInep: true };
    expect(linhasEscolhiveis(curso)).toEqual([]);
    expect(linhaEstaEliminada(curso, 12)).toBe(true);
    expect(decisaoPermitida(capacidades, umConflito(), curso, 12)).toBe(false);
    expect(decisaoPermitida(SEM_CAPACIDADES, umConflito(), umCurso(), 12)).toBe(false);
    expect(
      decisaoPermitida(
        capacidades,
        umConflito({ situacao: { vigente: true, pendente: true, editavel: false } }),
        umCurso(),
        12,
      ),
    ).toBe(false);
    expect(decisaoPermitida(capacidades, umConflito(), umCurso(), 12)).toBe(true);
  });
  it('preserva a precisão das médias', () => {
    for (const valor of [612.3456, 700, 0.1 + 0.2]) {
      expect(
        valorDaLinhaNoCurso(
          umCurso({
            valoresDasLinhas: [{ numeroDaLinha: 12, valorNaPrecisao: valor, eliminada: false }],
          }),
          12,
        ),
      ).toBe(String(valor).replace('.', ','));
    }
    expect(valorDaLinhaNoCurso(umCurso(), 99)).toBeNull();
  });
  it('compara notas e situações por área', () => {
    const nota = {
      areaCodigo: 'CN',
      nota: 5,
      situacao: {
        codigo: 'PRESENTE' as LinhaDoConflito['notas'][number]['situacao']['codigo'],
        rotulo: 'Presente',
      },
    };
    expect(areasQueDiferem([umaLinha({ notas: [nota] }), umaLinha({ notas: [nota] })]).size).toBe(
      0,
    );
    expect(
      areasQueDiferem([
        umaLinha({ notas: [nota] }),
        umaLinha({ notas: [{ ...nota, nota: 6 }] }),
      ]).has('CN'),
    ).toBe(true);
    expect(
      areasQueDiferem([
        umaLinha({ notas: [nota] }),
        umaLinha({
          notas: [
            {
              ...nota,
              situacao: {
                codigo: 'AUSENTE' as LinhaDoConflito['notas'][number]['situacao']['codigo'],
                rotulo: 'Ausente',
              },
            },
          ],
        }),
      ]).has('CN'),
    ).toBe(true);
  });
  it('resume números iguais ou diferentes e protege a identificação', () => {
    expect(
      resumoDoNumeroDoEnem([
        umaLinha(),
        umaLinha({ numeroDaLinha: 13, mesmoNumeroDoEnemQue: [12] }),
      ]),
    ).toBe('Mesmo número de inscrição no ENEM nas linhas 12 e 13');
    expect(
      resumoDoNumeroDoEnem([umaLinha(), umaLinha({ numeroDaLinha: 13, mesmoNumeroDoEnemQue: [] })]),
    ).toContain('diferentes');
    expect(identificacaoDoCandidato({ inscricaoId: '1', numeroDeInscricao: null })).toEqual({
      nome: 'sem permissão para ver',
      cpf: 'sem permissão para ver',
      semPermissao: true,
    });
  });
});
