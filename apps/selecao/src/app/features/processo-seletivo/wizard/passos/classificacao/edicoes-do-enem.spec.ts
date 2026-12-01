import { OrigemCandidatosCodigo, type ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { leiaute } from '../../../notas-do-enem/notas-do-enem.testing';
import { describe, expect, it } from 'vitest';

import type { WizardDraft } from '../../processo-seletivo.models';
import {
  anoDaEdicao,
  declaraEdicoesDoEnem,
  edicoesDoEnemDe,
  edicoesPorGravar,
} from './edicoes-do-enem';

const rascunho = (baseadoEmEnem: boolean, origem: OrigemCandidatosCodigo): WizardDraft =>
  ({
    classificacao: { baseadoEmEnem, edicoesEnem: [] },
    identificacao: { origemCandidatos: origem },
  }) as unknown as WizardDraft;

describe('declaraEdicoesDoEnem', () => {
  it('só com a nota do ENEM e a inscrição feita no processo', () => {
    expect(declaraEdicoesDoEnem(rascunho(true, OrigemCandidatosCodigo.INSCRICAO_PROPRIA))).toBe(
      true,
    );
    expect(declaraEdicoesDoEnem(rascunho(true, OrigemCandidatosCodigo.IMPORTACAO_EXTERNA))).toBe(
      false,
    );
    expect(declaraEdicoesDoEnem(rascunho(false, OrigemCandidatosCodigo.INSCRICAO_PROPRIA))).toBe(
      false,
    );
  });
});

describe('edicoesPorGravar', () => {
  const comEdicoes = (edicoes: string[], origem = OrigemCandidatosCodigo.INSCRICAO_PROPRIA) => {
    const draft = rascunho(true, origem);
    draft.classificacao.edicoesEnem = edicoes;
    return draft;
  };

  it('não há o que gravar com a mesma sequência', () => {
    expect(edicoesPorGravar(comEdicoes(['2025', '2026']), ['2025', '2026'])).toBe(false);
  });

  it('há o que gravar com a mesma lista em outra ordem, que o servidor guarda', () => {
    expect(edicoesPorGravar(comEdicoes(['2024', '2026']), ['2026', '2024'])).toBe(true);
  });

  it('há o que gravar com lista diferente da gravada', () => {
    expect(edicoesPorGravar(comEdicoes(['2025', '2026']), ['2025'])).toBe(true);
    expect(edicoesPorGravar(comEdicoes(['2025']), ['2025', '2026'])).toBe(true);
  });

  it('não há o que gravar no processo que não declara edições', () => {
    const importado = comEdicoes(['2025'], OrigemCandidatosCodigo.IMPORTACAO_EXTERNA);
    expect(edicoesPorGravar(importado, [])).toBe(false);
  });
});

describe('anoDaEdicao', () => {
  const catalogo = [
    leiaute('retorno', 'RETORNO', { primeiraEdicaoAtendida: 1990, ultimaEdicaoAtendida: 2020 }),
  ];
  it('aceita ano coberto com quatro algarismos e remove espaços', () => {
    expect(anoDaEdicao(' 1990 ', [], catalogo)).toEqual({ ano: '1990' });
  });

  it('respeita extremos, lacunas, união e limite superior aberto', () => {
    const intervalos = [
      ...catalogo,
      leiaute('outro', 'RETORNO', {
        primeiraEdicaoAtendida: 2022,
        ultimaEdicaoAtendida: null,
      }),
    ];
    for (const ano of ['1990', '2020', '2022', '9999']) {
      expect(anoDaEdicao(ano, [], intervalos)).toEqual({ ano });
    }
    for (const ano of ['1989', '2021']) {
      expect(anoDaEdicao(ano, [], intervalos)).toEqual({
        recusa: 'Nenhum leiaute de retorno atende esta edição.',
      });
    }
    expect(anoDaEdicao('2020', [], [])).toEqual({
      recusa: 'Nenhum leiaute de retorno atende esta edição.',
    });
  });

  it('não considera coberto um leiaute sem primeira edição e aceita último ano ausente', () => {
    const semInicio = leiaute('sem-inicio', 'RETORNO', { primeiraEdicaoAtendida: null });
    const semFim = leiaute('sem-fim', 'RETORNO', { primeiraEdicaoAtendida: 2020 });
    const semFimDeclarado = { ...semFim, ultimaEdicaoAtendida: undefined };
    expect(anoDaEdicao('2025', [], [semInicio])).toEqual({
      recusa: 'Nenhum leiaute de retorno atende esta edição.',
    });
    expect(anoDaEdicao('2025', [], [semFimDeclarado])).toEqual({ ano: '2025' });
  });

  it.each(['123', '12345'])(
    'recusa o valor com quantidade incorreta de algarismos: %s',
    (texto) => {
      expect(anoDaEdicao(texto, [], catalogo)).toEqual({
        recusa: 'Informe o ano com 4 algarismos.',
      });
    },
  );

  it('recusa uma edição repetida sem incluir o ano na mensagem', () => {
    expect(anoDaEdicao('1990', ['1990'], catalogo)).toEqual({
      recusa: 'Esta edição já está na lista.',
    });
  });
});

describe('edicoesDoEnemDe', () => {
  it('lê as edições gravadas pela ordem declarada', () => {
    const dto = {
      opcoesDosDados: [
        {
          dadoCodigo: 'EDICOES_DO_ENEM',
          quantidadeMinimaDeEscolhas: 1,
          quantidadeMaximaDeEscolhas: null,
          opcoes: [
            { codigo: '2026', rotulo: 'ENEM 2026' },
            { codigo: '2025', rotulo: 'ENEM 2025' },
          ],
        },
      ],
    } as unknown as ProcessoSeletivoDto;
    expect(edicoesDoEnemDe(dto)).toEqual(['2026', '2025']);
  });
});
