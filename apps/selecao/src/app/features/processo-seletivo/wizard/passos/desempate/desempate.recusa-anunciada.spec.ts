import { afterEach, describe, expect, it } from 'vitest';

import { IDENTIFICADOR_DO_PEDIDO_DE_TESTE } from '../../shared/gravacao/recusa-do-servidor.testing';
import {
  PROCESSO_ID,
  ROTA_DESEMPATE,
  ROTA_DETALHE,
  criterio,
} from './desempate.areas-enem.dados.testing';
import {
  montar,
  comQuadroGravado,
  type Montagem,
  conferirERestaurar,
  responderPendentes,
} from './desempate.areas-enem.montagem.testing';

const IDADE = {
  field: 'criterios[0].parametros.idadeMinima',
  code: 'outro',
  message: 'A idade mínima precisa ser maior que zero.',
};

const IDOSO = { regraCodigo: 'DESEMPATE_IDOSO', regraVersao: '1.0', idadeMinima: '60' };

async function gravarComStatus(m: Montagem, status: number) {
  m.store.processoSeletivoId.set(PROCESSO_ID);
  comQuadroGravado(m);
  m.store.patchSection('desempate', [{ ...criterio([]), ...IDOSO }]);
  const gravacao = m.componente.persistir();
  const corpo = {
    type: 'about:blank',
    title: 'Título genérico da raiz.',
    status,
    code: 'uniplus.validacao',
    traceId: IDENTIFICADOR_DO_PEDIDO_DE_TESTE,
    errors: [IDADE],
  };
  m.controller
    .expectOne((r) => r.url.endsWith(ROTA_DESEMPATE))
    .flush(corpo, {
      status,
      statusText: 'Recusa',
      headers: { 'content-type': 'application/problem+json' },
    });
  return gravacao;
}

/** A falha do servidor deixa a gravação incerta, e o passo relê o processo antes de responder. */
async function gravarComFalhaDoServidor(m: Montagem) {
  const gravacao = gravarComStatus(m, 500);
  await new Promise((resolve) => setTimeout(resolve));
  const lido = {
    id: PROCESSO_ID,
    classificacao: null,
    opcoesDeclaradas: [],
    criteriosDesempate: [],
  };
  m.controller.expectOne((r) => r.url.endsWith(ROTA_DETALHE)).flush(lido);
  return gravacao;
}

function textoDaRecusa(m: Montagem): string | undefined {
  m.fixture.detectChanges();
  return m.el.querySelector('#desemp-idade-erro-0')?.textContent?.trim();
}

describe('DesempatePassoComponent — recusa anunciada junto do campo', () => {
  afterEach(conferirERestaurar);

  it('a região viva da recusa da idade mínima está montada antes da recusa, vazia', async () => {
    const m = await montar();
    m.store.patchSection('desempate', [{ ...criterio([]), ...IDOSO }]);
    m.fixture.detectChanges();

    const regiao = m.el.querySelector('#desemp-idade-erro-0');
    expect(regiao?.getAttribute('aria-live')).toBe('polite');
    expect(regiao?.getAttribute('aria-atomic')).toBe('true');
    expect(regiao?.textContent?.trim()).toBe('');
  });

  it('a região viva da recusa da ordem das áreas fica na tela antes do seletor, vazia', async () => {
    const m = await montar();
    m.store.patchSection('desempate', [criterio(['REDACAO'])]);
    m.fixture.detectChanges();

    const regiao = m.el.querySelector('#desemp-areas-erro-0');
    expect(regiao?.getAttribute('aria-live')).toBe('polite');
    expect(regiao?.textContent?.trim()).toBe('');
    responderPendentes(m.controller);
  });

  it('a recusa de 422 entra na região viva e o campo a referencia', async () => {
    const m = await montar();

    await gravarComStatus(m, 422);

    expect(textoDaRecusa(m)).toBe('A idade mínima precisa ser maior que zero.');
    const campo = m.el.querySelector('#desemp-idade-0');
    expect(campo?.getAttribute('aria-describedby')).toBe('desemp-idade-erro-0');
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
  });

  it('na falha do servidor, a causa de campo não marca o campo e o resumo é o de antes', async () => {
    const m = await montar();

    const resultado = await gravarComFalhaDoServidor(m);

    expect(resultado).toMatchObject({ valid: false, messages: ['Título genérico da raiz.'] });
    expect(textoDaRecusa(m)).toBe('');
    expect(m.el.querySelector('#desemp-idade-0')?.getAttribute('aria-invalid')).toBeNull();
    responderPendentes(m.controller);
  });
});
