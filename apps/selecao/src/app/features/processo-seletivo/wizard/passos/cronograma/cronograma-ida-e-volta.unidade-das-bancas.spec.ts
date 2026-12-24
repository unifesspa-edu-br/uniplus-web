import { describe, expect, it } from 'vitest';

import { etapaCompletaDoServidor } from '../../shared/cronograma-com-declaracoes.testing';
import { hidratarDraft } from '../../shared/hidratacao';
import { DRAFT, dtoComCronograma } from '../../shared/hidratacao.testing';
import { etapaDoFormulario, grupoDaEtapa } from './cronograma-form';
import { comoComandoDeEtapa } from './cronograma-para-comando';

const UNIDADE = { origemId: 'unidade-b', sigla: 'UB', nome: 'Unidade B' };

function etapaLida(unidadeDasBancas?: typeof UNIDADE | null) {
  const etapas = [{ ...etapaCompletaDoServidor(), unidadeDasBancas }];
  return hidratarDraft(DRAFT, dtoComCronograma({ etapas })).cronograma.etapas[0];
}

describe('unidade que cuida das bancas da etapa', () => {
  it('continua declarada quando só o nome da etapa muda', () => {
    const grupo = grupoDaEtapa(etapaLida(UNIDADE));

    grupo.controls.nome.setValue('Entrevista');

    expect(comoComandoDeEtapa(etapaDoFormulario(grupo))).toMatchObject({
      nome: 'Entrevista',
      unidadeDasBancasId: UNIDADE.origemId,
    });
  });

  it.each([undefined, null])('não é enviada quando a leitura traz %s', (leitura) => {
    const comando = comoComandoDeEtapa(etapaDoFormulario(grupoDaEtapa(etapaLida(leitura))));

    expect(comando).not.toHaveProperty('unidadeDasBancasId');
  });
});
