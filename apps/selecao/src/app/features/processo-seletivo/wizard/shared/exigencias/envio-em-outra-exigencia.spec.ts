import { describe, expect, it } from 'vitest';

import type { ExigenciaDeDocumento, RegraDeComprovacao } from '../../processo-seletivo.models';
import {
  exigenciasCobradas,
  podemReceberOArquivo,
  situacaoDoEnvio,
  usamOArquivoDe,
} from './envio-em-outra-exigencia';
import { semVinculoComAsRemovidas } from './composicao-das-regras';
import { avisoDasQueUsamOArquivo } from './efeito-da-remocao';
import { exigencia, regraDoRascunho } from './exigencias.testing';

function regra(
  identificador: string,
  documento: Partial<ExigenciaDeDocumento> = {},
  campos: Partial<RegraDeComprovacao> = {},
): RegraDeComprovacao {
  return regraDoRascunho({
    forma: 'DOCUMENTO',
    identificadorNoRascunho: identificador,
    documento: exigencia({ chave: identificador, ...documento }),
    ...campos,
  });
}

function grupo(
  forma: RegraDeComprovacao['forma'],
  itens: readonly RegraDeComprovacao[],
): RegraDeComprovacao {
  return regraDoRascunho({ forma, itens });
}

function oferecidas(
  dependente: RegraDeComprovacao,
  outras: readonly RegraDeComprovacao[],
  coletaInscricao = false,
): readonly string[] {
  const lista = exigenciasCobradas({
    regrasDeComprovacao: [dependente, ...outras],
    emTodasAsFases: [],
  });
  const formularioDe = (documento: ExigenciaDeDocumento) =>
    documento.formularioCodigo ?? 'HABILITACAO';
  return podemReceberOArquivo({
    dependente: lista[0],
    lista,
    coletaInscricao,
    formularioDe,
  }).map((item) => item.identificadorNoRascunho);
}

describe('Exigências que podem receber o arquivo', () => {
  it('oferece a exigência gravada do mesmo documento, fase e formulário', () => {
    expect(oferecidas(regra('usa'), [regra('recebe')])).toEqual(['recebe']);
  });

  it('não oferece a que o servidor recusaria', () => {
    const outras = [
      regra('sem_chave', { chave: null }),
      regra('outro_tipo', { tipoDocumentoId: 'outro' }),
      regra('outra_fase', { faseCodigo: 'ISENCAO' }),
      regra('outro_formulario', { formularioCodigo: 'OUTRO' }),
      regra('em_cadeia', { exigenciaDeEnvioChave: 'terceira' }),
      regra('condicional', { aplicabilidade: 'CONDICIONAL' }),
      regra('repetida', {}, { grupoDoFormularioParaRepeticao: 'familia' }),
      grupo('QUANTIDADE_MINIMA_DE_ITENS', [regra('alternativa')]),
      regra('recebe'),
    ];

    expect(oferecidas(regra('usa'), outras)).toEqual(['recebe']);
  });

  it('exige que a indicada peça ao menos a mesma quantidade, identificada do mesmo modo', () => {
    const mensal = { criterioDeDistincao: 'COMPETENCIA_MENSAL', dataReferencia: '2027-01-01' };
    const dependente = regra('usa', {}, { ...mensal, quantidadeMinima: 3 });
    const outras = [
      regra('menos', {}, { ...mensal, quantidadeMinima: 2 }),
      regra('sem_distincao', {}, { quantidadeMinima: 3 }),
      regra('recebe', {}, { ...mensal, quantidadeMinima: 3 }),
    ];

    expect(oferecidas(dependente, outras)).toEqual(['recebe']);
  });

  it('nada oferece na fase que coleta a inscrição', () => {
    expect(oferecidas(regra('usa'), [regra('recebe')], true)).toEqual([]);
  });

  it('nada oferece à exigência que já recebe o arquivo de outra', () => {
    const terceira = regra('terceira', { exigenciaDeEnvioChave: 'usa' });

    expect(oferecidas(regra('usa'), [terceira, regra('recebe')])).toEqual([]);
  });

  it('nada oferece à exigência que se repete', () => {
    const dependente = regra('usa', {}, { grupoDoFormularioParaRepeticao: 'familia' });

    expect(oferecidas(dependente, [regra('recebe')])).toEqual([]);
  });
});

describe('Retirada da exigência que recebe o arquivo', () => {
  const recebe = regra('recebe');
  const usa = regra('usa', { exigenciaDeEnvioChave: 'recebe' });
  const quebrada = regra('quebrada', { exigenciaDeEnvioChave: 'ausente' });

  it('diz quais exigências usam o arquivo dela', () => {
    const lista = exigenciasCobradas({
      regrasDeComprovacao: [recebe, usa, quebrada],
      emTodasAsFases: [],
    });

    expect(usamOArquivoDe(lista[0], lista).map((i) => i.identificadorNoRascunho)).toEqual(['usa']);
  });

  it('devolve as dependentes ao próprio envio, e deixa o vínculo que já estava quebrado', () => {
    const depois = semVinculoComAsRemovidas([recebe, usa, quebrada], [usa, quebrada]);

    expect(depois.map((item) => item.documento?.exigenciaDeEnvioChave)).toEqual([null, 'ausente']);
  });
});

describe('Aviso da retirada', () => {
  it('nomeia quem usa o arquivo e o que passa a acontecer', () => {
    expect(avisoDasQueUsamOArquivo([])).toBe('');
    expect(avisoDasQueUsamOArquivo(['Histórico (2º de 3)', 'Histórico (3º de 3)'])).toBe(
      ' Histórico (2º de 3) e Histórico (3º de 3) usam o arquivo enviado nesta exigência; ' +
        'cada uma passará a pedir o próprio arquivo.',
    );
  });
});

describe('Vínculo com exigência de outra fase', () => {
  const aceito = (quantidadeDaDependente: number) => {
    const lista = exigenciasCobradas({
      regrasDeComprovacao: [
        regra('usa', {}, { quantidadeMinima: quantidadeDaDependente }),
        regra('recebe', { faseCodigo: 'ISENCAO' }),
      ],
      emTodasAsFases: [],
    });
    const envio = {
      dependente: lista[0],
      lista,
      coletaInscricao: false,
      formularioDe: () => 'INSCRICAO',
    };
    return situacaoDoEnvio(envio, 'recebe').indicadaAceita;
  };

  it('é aceito quando só a fase difere, e deixa de ser quando outra condição falha', () => {
    expect([aceito(1), aceito(2)]).toEqual([true, false]);
  });
});
