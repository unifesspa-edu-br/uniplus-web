import { describe, expect, it } from 'vitest';
import { FormaDeAberturaDoRecurso, RegraDeDivisaoDeVotos } from '@uniplus/shared-data/selecao';
import { removerBanca } from './bancas.edicao';
import {
  bancasCandidatasDaPublicacaoPrevista,
  definirBancaResponsavelDaPublicacaoPrevista,
  definirBancasQuePublicamNaPublicacaoPrevista,
  definirFormaDeAberturaDoRecursoDaEtapa,
  definirFormaDeAberturaDoRecursoDaFase,
  definirRegraDeDivisaoDeVotosDaEtapa,
} from './autoridade-e-recurso.edicao';

const lugar = { tipo: 'fase', chave: 'fase' } as const;
const publicacao = { atoCodigo: 'ATO', futuro: 'preservado' };
const forma = FormaDeAberturaDoRecurso.RESULTADO_PRELIMINAR_CONSOLIDADO;

describe('autoridade e recurso', () => {
  it('troca escolhas exclusivas e conserva a ordem sem repeticao', () => {
    const singular = definirBancaResponsavelDaPublicacaoPrevista(publicacao, 'a');
    const plural = definirBancasQuePublicamNaPublicacaoPrevista(singular, ['b', 'a', 'b']);
    expect(plural).toEqual({
      atoCodigo: 'ATO',
      futuro: 'preservado',
      bancasQuePublicamChaves: ['b', 'a'],
    });
    expect(definirBancaResponsavelDaPublicacaoPrevista(plural, 'a')).toEqual(singular);
    expect(definirBancaResponsavelDaPublicacaoPrevista(singular, undefined)).toEqual(publicacao);
    expect(definirBancasQuePublicamNaPublicacaoPrevista(plural, undefined)).toEqual(publicacao);
  });
  it('faz ida e volta preservando campos desconhecidos', () => {
    const regra = { regraCodigo: 'REGRA', futuro: 1 };
    expect(
      definirFormaDeAberturaDoRecursoDaFase(
        definirFormaDeAberturaDoRecursoDaFase(regra, forma),
        undefined,
      ),
    ).toEqual(regra);
    expect(
      definirFormaDeAberturaDoRecursoDaEtapa(
        definirFormaDeAberturaDoRecursoDaEtapa(regra, forma),
        undefined,
      ),
    ).toEqual(regra);
    const documento = {
      formato: 'uniplus.selecao.configuracao' as const,
      versaoFormato: 1 as const,
      etapas: [{ chave: 'etapa', futuro: 1 }],
    };
    const valor = RegraDeDivisaoDeVotos.RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA;
    const editado = definirRegraDeDivisaoDeVotosDaEtapa(documento, 'etapa', valor);
    expect(definirRegraDeDivisaoDeVotosDaEtapa(editado, 'etapa', undefined)).toEqual(documento);
    expect(definirRegraDeDivisaoDeVotosDaEtapa(documento, 'fase', valor)).toEqual(documento);
  });
  it('conserva referencia retirada e oferece apenas bancas do lugar', () => {
    const documento = {
      formato: 'uniplus.selecao.configuracao' as const,
      versaoFormato: 1 as const,
      cronograma: {
        fases: [
          {
            chave: 'fase',
            tipoFaseCodigo: 'TIPO',
            noMesmoMomentoDaAnterior: false,
            bancasRequeridas: [{ chave: 'a', tipoBancaCodigo: 'TIPO' }],
            publicacoesPrevistas: [{ atoCodigo: 'ATO', bancaResponsavelChave: 'a' }],
          },
        ],
      },
      etapas: [{ chave: 'etapa', bancas: [{ chave: 'b', tipoBancaCodigo: 'TIPO' }] }],
    };
    const atualizado = removerBanca(documento, lugar, 'a');
    expect(atualizado.cronograma?.fases?.[0].publicacoesPrevistas?.[0].bancaResponsavelChave).toBe(
      'a',
    );
    expect(bancasCandidatasDaPublicacaoPrevista(atualizado, lugar)).toEqual([]);
    expect(
      bancasCandidatasDaPublicacaoPrevista(atualizado, { tipo: 'etapa', chave: 'etapa' }).map(
        (banca) => banca.chave,
      ),
    ).toEqual(['b']);
  });
});
