import {
  conferirDica,
  conferirErroDeTitulares,
  digitarEApagar,
} from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { describe, expect, it } from 'vitest';
import { montarBancaComFaixa } from './bancas-com-faixa.testing';
import { usarCronograma, type ContextoDoCronograma } from './cronograma-passo.testing';
import { ROTA_ETAPAS, ROTA_FASES } from './cronograma.testing';

describe('Titulares da banca da etapa', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  it('recusa titulares apagados junto ao campo', async () => {
    const campo = montarCampoApagado();
    const resultado = await tela.componente.persistir();
    tela.detectar();
    expect(resultado.valid).toBe(false);
    conferirErroDeTitulares(tela.nativo, campo);
    tela.controller.expectNone(ROTA_ETAPAS);
    tela.controller.expectNone(ROTA_FASES);
  });

  function montarCampoApagado(): HTMLInputElement {
    montarBancaComFaixa(tela, true);
    const campo = tela.nativo.querySelector<HTMLInputElement>('input[id$="-integrantes"]');
    if (!campo) throw new Error('Campo de titulares ausente.');
    digitarEApagar(campo, () => tela.detectar());
    return campo;
  }

  it.each([
    ['mostra e descreve a faixa de titulares', true],
    ['não mostra dica para número fixo', false],
  ])('%s', (_descricao, temFaixa) => {
    montarBancaComFaixa(tela, temFaixa);
    conferirDica(tela.nativo, temFaixa);
  });
});
