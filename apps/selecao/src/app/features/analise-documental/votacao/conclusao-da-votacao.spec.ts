import {
  RespostaDaConferenciaCodigo,
  SentidoDoMotivoCodigo,
  SituacaoDaVotacaoCodigo,
  ResultadoDaAnaliseCodigo,
  type ParecerVigenteDto,
  type PedidoDeVotoDto,
  type VotacaoDto,
  type VotoDto,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { cadastroAberto } from '../cadastro/cadastro.testing';
import {
  conclusaoDoEncerramento,
  conclusaoDoParecerFinal,
  conclusaoDoVoto,
} from './conclusao-da-votacao';
import { APURADA, VOTACAO_ABERTA, comParticipacao } from './votacao.testing';

const ENVIADO: PedidoDeVotoDto = {
  numeroDaVotacao: 1,
  sentido: SentidoDoMotivoCodigo.DESFAVORAVEL,
  marcacoes: [
    { chave: 'c1', resposta: RespostaDaConferenciaCodigo.ATENDIDO },
    { chave: 'c2', resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO },
  ],
  observacao: 'Não confere.',
};
const GRAVADO: VotoDto = {
  sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
  marcacoes: [...ENVIADO.marcacoes]
    .reverse()
    .map((marcacao) => ({ ...marcacao, texto: 'Item conferido' })),
  observacao: 'Não confere.'.normalize('NFD'),
};
const ANTERIOR: VotoDto = { ...GRAVADO, observacao: 'Voto anterior.' };
const APURADA_DA_PRIMEIRA: VotacaoDto = {
  ...APURADA,
  numeroDaVotacao: 1,
  votacaoAnteriorSemDecisao: null,
};
const SEGUINTE: VotacaoDto = {
  ...VOTACAO_ABERTA,
  numeroDaVotacao: 2,
  votacaoAnteriorSemDecisao: 1,
};
const DEVOLVIDA: VotacaoDto = { ...VOTACAO_ABERTA, numeroDaVotacao: 3 };

function comMeuVoto(meuVoto: VotoDto, votacao: Partial<VotacaoDto> = {}): VotacaoDto {
  return comParticipacao({ meuVoto }, votacao);
}

const DECISAO = { motivoId: 'm1', fundamentacao: 'Situação atual.', itensDoEdital: ['9.14'] };
const VIGENTE: ParecerVigenteDto = {
  ...DECISAO,
  parecerId: 'p2',
  numero: 2,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  itens: [],
  marcacoes: [],
  registradoEm: '2027-02-05T15:00:00Z',
};
const comVigente = (parcial: Partial<ParecerVigenteDto>) =>
  cadastroAberto({ parecerVigente: { ...VIGENTE, ...parcial } });
const ENCERRADA = { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer' };

describe('o que a consulta mostra sobre o envio da votação', () => {
  it.each([
    ['o voto lido é o enviado, em outra ordem e normalização', comMeuVoto(GRAVADO), 'registrado'],
    ['a mesma votação segue aberta sem o voto', VOTACAO_ABERTA, 'nao-registrado'],
    ['a votação encerrou sem o voto', APURADA_DA_PRIMEIRA, 'diferente'],
    ['abriu a votação seguinte', SEGUINTE, 'diferente'],
    ['há outro voto da mesma pessoa', comMeuVoto(ANTERIOR), 'diferente'],
  ])('voto: quando %s, conclui %s', (_caso, votacao, conclusao) => {
    expect(conclusaoDoVoto(null, ENVIADO)(votacao)).toBe(conclusao);
  });

  it('voto: a alteração que não chegou deixa o anterior, e ela não consta', () => {
    expect(conclusaoDoVoto(ANTERIOR, ENVIADO)(comMeuVoto(ANTERIOR))).toBe('nao-registrado');
  });

  it.each([
    ['a mesma votação já não está aberta', APURADA_DA_PRIMEIRA, 'registrado'],
    ['a seguinte diz que ela ficou sem decisão', SEGUINTE, 'registrado'],
    ['ela segue aberta', VOTACAO_ABERTA, 'nao-registrado'],
    ['há outra votação sem relação com ela', DEVOLVIDA, 'diferente'],
    ['o voto mudou, com ela fechada', comMeuVoto(ANTERIOR, { situacao: ENCERRADA }), 'registrado'],
  ])('encerramento: quando %s, conclui %s', (_caso, votacao, conclusao) => {
    expect(conclusaoDoEncerramento(1)(votacao)).toBe(conclusao);
  });

  it.each([
    ['não há parecer', cadastroAberto(), 'nao-registrado'],
    ['o parecer é o que já valia', comVigente({ parecerId: 'p1' }), 'nao-registrado'],
    [
      'há um novo com o mesmo conteúdo',
      comVigente({ fundamentacao: ' Situação atual. '.normalize('NFD') }),
      'registrado',
    ],
    ['o novo tem outro motivo', comVigente({ motivoId: 'm2' }), 'diferente'],
    ['o novo tem outros itens', comVigente({ itensDoEdital: [] }), 'diferente'],
  ])('parecer final: quando %s, conclui %s', (_caso, cadastro, conclusao) => {
    const enviado = { numeroDaVotacao: 1, ...DECISAO };
    expect(conclusaoDoParecerFinal('p1', enviado)(cadastro)).toBe(conclusao);
  });
});
