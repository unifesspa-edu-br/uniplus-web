import { describe, expect, it } from 'vitest';

import { atosQueAdmitemCorrecao, idsJaCorrigidos, type AtoDaCadeia } from './cadeia-de-correcao';

function ato(id: string, sobrescritas: Partial<AtoDaCadeia> = {}): AtoDaCadeia {
  return {
    id,
    corrigidaPor: null,
    tipoCodigo: 'AVISO',
    ...sobrescritas,
  };
}

const correcao = (atoId: string): NonNullable<AtoDaCadeia['corrigidaPor']> => ({
  atoId,
  tipoNome: 'Errata',
  numero: null,
  natureza: {
    codigo: 'ERRATA' as NonNullable<AtoDaCadeia['corrigidaPor']>['natureza']['codigo'],
    rotulo: 'Errata',
  },
});

describe('atosQueAdmitemCorrecao', () => {
  const nenhumCongela: ReadonlySet<string> = new Set();

  it('deixa de oferecer o ato original quando a correção dele já existe', () => {
    const aviso = ato('aviso', { corrigidaPor: correcao('errata') });
    const errata = ato('errata', { tipoCodigo: 'ERRATA' });

    const oferecidos = atosQueAdmitemCorrecao([errata, aviso], nenhumCongela);

    expect(oferecidos.map((a) => a.id)).toEqual(['errata']);
  });

  it('oferece só o mais recente da cadeia, que é o que a correção seguinte aponta', () => {
    const aviso = ato('aviso', { corrigidaPor: correcao('errata-1') });
    const errata1 = ato('errata-1', { tipoCodigo: 'ERRATA', corrigidaPor: correcao('errata-2') });
    const errata2 = ato('errata-2', { tipoCodigo: 'ERRATA' });

    const oferecidos = atosQueAdmitemCorrecao([errata2, errata1, aviso], nenhumCongela);

    expect(oferecidos.map((a) => a.id)).toEqual(['errata-2']);
  });

  it('oferece o ato publicado que ainda não foi corrigido', () => {
    expect(atosQueAdmitemCorrecao([ato('aviso')], nenhumCongela).map((a) => a.id)).toEqual([
      'aviso',
    ]);
  });

  it('não oferece o ato de um tipo que congela a configuração, que só se corrige por retificação do edital', () => {
    const edital = ato('edital', { tipoCodigo: 'EDITAL_ABERTURA' });
    const aviso = ato('aviso');

    const oferecidos = atosQueAdmitemCorrecao([aviso, edital], new Set(['EDITAL_ABERTURA']));

    expect(oferecidos.map((a) => a.id)).toEqual(['aviso']);
  });
});

describe('idsJaCorrigidos', () => {
  it('reúne os atos que já foram corrigidos, mesmo quando o corretor está fora da lista', () => {
    const atos = [ato('a', { corrigidaPor: correcao('fora') }), ato('b'), ato('c')];

    expect([...idsJaCorrigidos(atos)]).toEqual(['a']);
  });
});
