import { describe, expect, it } from 'vitest';

import { avisosADizer } from './avisos-a-dizer';

describe('avisosADizer', () => {
  it('diz de uma vez só os avisos que mudaram', () => {
    const anteriores = ['Prazo aberto.', null, 'Há itens.'];

    expect(avisosADizer(['Prazo aberto.', 'Motivo.', 'Há itens. Outro.'], anteriores)).toBe(
      'Motivo. Há itens. Outro.',
    );
  });

  it('não repete o que outro aviso do mesmo momento já diz', () => {
    expect(avisosADizer(['Enviado. Vale o que você enviou.', 'Vale o que você enviou.'], [])).toBe(
      'Enviado. Vale o que você enviou.',
    );
  });

  it('não diz nada quando nada mudou nem quando o aviso saiu', () => {
    expect(avisosADizer(['Prazo aberto.', null], ['Prazo aberto.', 'Motivo.'])).toBe('');
  });
});
