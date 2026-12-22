import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { OfertaNoServidor } from './oferta-no-servidor';
import { dtoCom } from './shared/hidratacao.testing';

const derivacoes = [{ codigoDado: 'MODALIDADE', regras: [] }];
const dto = { ...dtoCom([]), derivacoesDaOferta: derivacoes };
const aceito = {
  regraDeOcupacao: { codigo: 'ocupacao', versao: '1' },
  ordemDeOcupacao: ['AC'],
  regraDoQuadroDeRemanejamento: { codigo: 'quadro', versao: '1' },
  quadroDeRemanejamento: [{ modalidadeCodigo: 'AC', destinos: null }],
  regraDoMomentoDoRemanejamento: { codigo: 'anterior', versao: '1' },
};

describe('oferta lida do servidor', () => {
  it('registra as regras das modalidades e as derivações da oferta', () => {
    const oferta = new OfertaNoServidor();
    oferta.registrarLida({
      ...dto,
      ...dtoCom([
        {
          modalidades: [
            { codigo: 'AC', descricao: 'Ampla concorrência', regraDeAplicabilidade: [] },
          ],
        },
      ]),
    });
    expect(oferta.regrasDasModalidades().map((item) => item.codigo)).toEqual(['AC']);
    expect(oferta.derivacoesDaOferta()).toEqual(derivacoes);
  });

  it('reinicia as regras das modalidades e as derivações', () => {
    const oferta = new OfertaNoServidor();
    const lida = {
      ...dtoCom([
        {
          modalidades: [
            { codigo: 'AC', descricao: 'Ampla concorrência', regraDeAplicabilidade: [] },
          ],
        },
      ]),
      derivacoesDaOferta: derivacoes,
    };
    oferta.registrarLida(lida);
    oferta.reiniciar();
    expect(oferta.regrasDasModalidades()).toEqual([]);
    expect(oferta.derivacoesDaOferta()).toEqual([]);
  });

  const comModalidade = [{ modalidades: [] }];
  const semRegra = { regraDoMomentoDoRemanejamento: null };
  const comRegra = { regraDoMomentoDoRemanejamento: { codigo: 'momento', versao: '1' } };

  it.each([
    ['sem preenchimento', comModalidade, null, null],
    ['sem distribuição', [], semRegra, null],
    ['gravado sem a regra', comModalidade, semRegra, { regra: null }],
    ['gravado com a regra', comModalidade, comRegra, { regra: { codigo: 'momento', versao: '1' } }],
  ])('registra o momento do remanejamento %s', (_caso, distribuicao, preenchimento, esperado) => {
    const oferta = new OfertaNoServidor();
    oferta.registrarPreenchimentoGravado(aceito);

    oferta.registrarLida({
      ...dtoCom(distribuicao),
      preenchimentoDasVagas: preenchimento,
    } as unknown as ProcessoSeletivoDto);

    expect(oferta.momentoDoRemanejamento()).toEqual(esperado);
  });

  it('guarda o preenchimento que o servidor aceitou, com as três regras', () => {
    const oferta = new OfertaNoServidor();

    oferta.registrarPreenchimentoGravado(aceito);

    expect(oferta.preenchimento()).toEqual({
      ...aceito,
      quadroDeRemanejamento: [{ modalidadeCodigo: 'AC', destinos: [] }],
    });
    expect(oferta.momentoDoRemanejamento()).toEqual({
      regra: aceito.regraDoMomentoDoRemanejamento,
    });
  });

  it('substitui o preenchimento aceito pelo da leitura seguinte', () => {
    const oferta = new OfertaNoServidor();
    oferta.registrarPreenchimentoGravado(aceito);

    oferta.registrarLida({
      ...dtoCom([]),
      preenchimentoDasVagas: { ordemDeOcupacao: ['LIDA'] },
    } as unknown as ProcessoSeletivoDto);

    expect(oferta.preenchimento()?.ordemDeOcupacao).toEqual(['LIDA']);
    expect(oferta.preenchimento()?.regraDeOcupacao).toBeNull();
  });

  it('reinicia o preenchimento e o momento do remanejamento', () => {
    const oferta = new OfertaNoServidor();
    oferta.registrarPreenchimentoGravado(aceito);

    oferta.reiniciar();

    expect(oferta.preenchimento()).toBeNull();
    expect(oferta.momentoDoRemanejamento()).toBeNull();
  });
});
