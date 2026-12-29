import { describe, expect, it } from 'vitest';
import { configuracaoDoEnemValida, escopoDoEnem, etapaDoEnemPublicada } from './escopo-do-enem';

describe('etapaDoEnemPublicada', () => {
  it('escolhe a etapa cuja nota vem do ENEM', () => {
    expect(
      etapaDoEnemPublicada({
        etapas: [
          { id: 'a', nome: 'Etapa a', tipoEtapa: { notaDeOrigemNoEnem: false } },
          { id: 'b', nome: 'Etapa b', tipoEtapa: { notaDeOrigemNoEnem: true } },
        ],
      }),
    ).toEqual({ id: 'b', nome: 'Etapa b' });
  });

  it.each([
    null,
    [],
    {},
    { etapas: [{}] },
    { etapas: [{ id: 'a', nome: 'Etapa' }] },
    { etapas: [{ nome: 'Etapa', tipoEtapa: { notaDeOrigemNoEnem: true } }] },
    { etapas: [{ id: 'a', tipoEtapa: { notaDeOrigemNoEnem: true } }] },
    { etapas: [{ id: 'a', nome: 'Etapa', tipoEtapa: { notaDeOrigemNoEnem: false } }] },
  ])('não encontra etapa válida em %s', (configuracao) => {
    expect(etapaDoEnemPublicada(configuracao)).toBeNull();
  });
});

describe('escopoDoEnem', () => {
  it('informa ausência de etapa', () => {
    expect(escopoDoEnem(null, null)).toEqual({ situacao: 'semEtapa' });
    expect(escopoDoEnem(null, [])).toEqual({ situacao: 'semEtapa' });
  });
  it('informa falta de acesso às edições', () => {
    expect(escopoDoEnem({ id: 'b', nome: 'Etapa b' }, null)).toEqual({
      situacao: 'semAcessoAsEdicoes',
    });
  });
  it('informa ausência de edições', () => {
    expect(escopoDoEnem({ id: 'b', nome: 'Etapa b' }, [])).toEqual({ situacao: 'semEdicoes' });
  });
  it('preserva a ordem das edições', () => {
    const etapa = { id: 'b', nome: 'Etapa b' };
    expect(escopoDoEnem(etapa, ['2026', '2025'])).toEqual({
      situacao: 'pronto',
      etapa,
      edicoes: ['2026', '2025'],
    });
  });
});

describe('configuracaoDoEnemValida', () => {
  it('aceita ausência de etapa e etapas com origem declarada', () => {
    expect(configuracaoDoEnemValida({ etapas: [] })).toBe(true);
    expect(
      configuracaoDoEnemValida({
        etapas: [{ id: 'a', nome: 'Prova', tipoEtapa: { notaDeOrigemNoEnem: false } }],
      }),
    ).toBe(true);
  });
  it.each([null, {}, { etapas: [{}] }, { etapas: [{ id: 'a', nome: 'Prova', tipoEtapa: {} }] }])(
    'recusa configuração incompleta %s',
    (configuracao) => {
      expect(configuracaoDoEnemValida(configuracao)).toBe(false);
    },
  );
});
