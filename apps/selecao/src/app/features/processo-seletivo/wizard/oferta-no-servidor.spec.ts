import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { OfertaNoServidor } from './oferta-no-servidor';
import { dtoCom } from './shared/hidratacao.testing';

const derivacoes = [{ codigoDado: 'MODALIDADE', regras: [] }];
const dto = { ...dtoCom([]), derivacoesDaOferta: derivacoes };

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
    oferta.registrarMomentoGravado({ codigo: 'anterior', versao: '1' });

    oferta.registrarLida({
      ...dtoCom(distribuicao),
      preenchimentoDasVagas: preenchimento,
    } as unknown as ProcessoSeletivoDto);

    expect(oferta.momentoDoRemanejamento()).toEqual(esperado);
  });

  it('reinicia o momento do remanejamento', () => {
    const oferta = new OfertaNoServidor();
    oferta.registrarMomentoGravado(null);

    oferta.reiniciar();

    expect(oferta.momentoDoRemanejamento()).toBeNull();
  });
});
