import { describe, expect, it } from 'vitest';

import { CATALOGO, distribuicao } from './distribuicao-de-vagas.testing';
import { comPadraoAplicado } from './edicao-do-quadro';
import { comAlteracaoDaOferta, comConfiguracaoPropria, seguindoOPadrao } from './oferta-propria';
import { padraoDaOferta } from './padrao-do-edital';

const OFERTAS = [
  distribuicao({ ofertaCursoId: 'oferta-1', voBase: '10' }),
  distribuicao({ ofertaCursoId: 'oferta-2', voBase: '20' }),
];
const PADRAO = padraoDaOferta(OFERTAS[0]);

function percentuais(ofertas: readonly { readonly pr: string }[]): string[] {
  return ofertas.map((oferta) => oferta.pr);
}

describe('oferta com configuração própria', () => {
  it('muda só a oferta alterada', () => {
    const alteradas = comAlteracaoDaOferta(
      OFERTAS,
      { ofertaCursoId: 'oferta-2', patch: { pr: '0,75' } },
      CATALOGO,
    );

    expect(percentuais(alteradas)).toEqual(['0,5', '0,75']);
  });

  it('mantém o percentual próprio quando o padrão muda depois', () => {
    const propria = comConfiguracaoPropria(
      comAlteracaoDaOferta(OFERTAS, { ofertaCursoId: 'oferta-2', patch: { pr: '0,75' } }, CATALOGO),
      'oferta-2',
    );

    const aplicadas = comPadraoAplicado(propria, { ...PADRAO, pr: '0,9' }, CATALOGO);

    expect(percentuais(aplicadas)).toEqual(['0,9', '0,75']);
  });

  it('volta a seguir o padrão sem perder o total da oferta', () => {
    const propria = comConfiguracaoPropria(OFERTAS, 'oferta-2');
    const diferente = comAlteracaoDaOferta(
      propria,
      { ofertaCursoId: 'oferta-2', patch: { pr: '0,75' } },
      CATALOGO,
    );

    const voltou = seguindoOPadrao(diferente, 'oferta-2', PADRAO, CATALOGO);

    expect(voltou[1]).toMatchObject({ pr: '0,5', voBase: '20', propria: false });
  });
});
