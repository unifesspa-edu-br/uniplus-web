import type { HttpTestingController } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { FaseDoCronograma } from '../../../processo-seletivo.models';
import { fase, montarFase } from '../fase.testing';
import { conferirSemPendenciasDosMotivos } from '../motivos/motivos-nos-passos.testing';

describe('PublicacoesDaFaseComponent: ids que descrevem os seletores da publicação', () => {
  let controller: HttpTestingController;
  let nativo: HTMLElement;
  let comCronograma: (...fases: readonly FaseDoCronograma[]) => void;

  beforeEach(async () => {
    ({ controller, nativo, comCronograma } = await montarFase());
  });

  afterEach(() => conferirSemPendenciasDosMotivos(controller));

  const descricaoDe = (sufixo: string): string | null => {
    const campo = nativo.querySelector(`#fase-AVALIACAO-${sufixo}-0`);
    expect(campo).not.toBeNull();
    return campo?.getAttribute('aria-describedby') ?? null;
  };

  it('cita só a ajuda da lista quando não há erro da lista nem publicação preliminar', () => {
    comCronograma(fase({ produtos: [{ atoCodigo: 'COMUNICADO', papel: null }] }));

    expect(descricaoDe('produto-ato')).toBe('fase-AVALIACAO-produtos-ajuda');
    expect(descricaoDe('produto-papel')).toBe('fase-AVALIACAO-produtos-ajuda');
  });

  it('cita o erro da lista antes da ajuda quando a conferência local acusa a lista', () => {
    comCronograma(fase({ produtos: [{ atoCodigo: '', papel: null }] }));

    expect(descricaoDe('produto-ato')).toBe(
      'fase-AVALIACAO-produtos-erro fase-AVALIACAO-produtos-ajuda',
    );
  });

  it('cita a ajuda e depois a orientação do definitivo quando a fase publica o preliminar', () => {
    comCronograma(fase({ produtos: [{ atoCodigo: 'RESULTADO_PRELIMINAR', papel: 'PRELIMINAR' }] }));

    expect(descricaoDe('produto-ato')).toBe(
      'fase-AVALIACAO-produtos-ajuda fase-AVALIACAO-produtos-definitivo',
    );
  });
});
