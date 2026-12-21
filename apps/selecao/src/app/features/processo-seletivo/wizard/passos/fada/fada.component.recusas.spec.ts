import { describe, expect, it } from 'vitest';

import { BASE_LEGAL_ID, ROTA_FADA, montarPasso } from './fada.component.testing';

const CAUSA_DO_FATOR = { field: 'fator', code: 'fator_invalido', message: 'Fator inválido.' };
const CAUSA_DO_TETO = { field: 'teto', code: 'teto_invalido', message: 'Teto inválido.' };
const OUTRA_CAUSA_DO_FATOR = {
  ...CAUSA_DO_FATOR,
  code: 'fator_acima',
  message: 'Fator acima do teto.',
};
const CAUSA_GERAL = { code: 'processo_publicado', message: 'O processo já foi publicado.' };

function recusaCom(errors: readonly object[]) {
  return {
    type: 'about:blank',
    title: 'A configuração do Fator de Atenuação foi recusada.',
    status: 422,
    code: 'uniplus.selecao.validacao',
    traceId: '0af7651916cd43dd8448eb211c80319c',
    errors,
  };
}

const RECUSA_COM_TRES_CAUSAS = recusaCom([
  CAUSA_DO_FATOR,
  { field: 'municipios[2]', code: 'municipio_repetido', message: 'Município repetido.' },
  { code: 'processo_publicado', message: 'O processo já foi publicado.' },
]);

function montarPassoPreenchido() {
  const passo = montarPasso();
  passo.componente.escolherAplicacao(true);
  passo.componente.escolherRegra('BONUS-MULTIPLICATIVO|1.0');
  passo.componente.alterarFator('1.2');
  passo.componente.escolherBaseLegal(BASE_LEGAL_ID);
  passo.fixture.detectChanges();
  return passo;
}

/** Grava o passo preenchido, responde com a recusa e devolve a tela e as mensagens do passo. */
async function gravarComRecusa(recusa: object) {
  const passo = montarPassoPreenchido();
  const gravacao = passo.componente.persistir();
  passo.controller.expectOne(ROTA_FADA).flush(recusa, {
    status: 422,
    statusText: 'Unprocessable Entity',
    headers: { 'Content-Type': 'application/problem+json' },
  });
  const mensagens = (await gravacao).messages ?? [];
  passo.fixture.detectChanges();
  passo.controller.verify();
  return { ...passo, mensagens, tela: passo.fixture.nativeElement as HTMLElement };
}

describe('FadaPassoComponent — recusa da gravação', () => {
  it('mostra a causa do campo junto dele', async () => {
    const { tela } = await gravarComRecusa(RECUSA_COM_TRES_CAUSAS);

    expect(tela.querySelector('#f-fada-fator-recusa')?.textContent).toContain('Fator inválido.');
    expect(tela.querySelector('#f-fada-fator')?.getAttribute('aria-describedby')).toBe(
      'f-fada-fator-recusa',
    );
  });

  it('leva as demais causas à mensagem do passo', async () => {
    const { mensagens } = await gravarComRecusa(RECUSA_COM_TRES_CAUSAS);

    expect(mensagens).toEqual([
      'Multiplicador da nota: Fator inválido. (código fator_invalido)',
      'Município repetido. (código municipio_repetido)',
      'O processo já foi publicado. (código processo_publicado)',
    ]);
  });

  it('editar o campo tira a recusa dele e mantém a dos outros', async () => {
    const passo = await gravarComRecusa(recusaCom([CAUSA_DO_FATOR, CAUSA_DO_TETO]));

    passo.componente.alterarFator('1.3');
    passo.fixture.detectChanges();

    expect(passo.tela.querySelector('#f-fada-fator-recusa')).toBeNull();
    expect(passo.tela.querySelector('#f-fada-fator')?.getAttribute('aria-invalid')).toBeNull();
    expect(passo.tela.querySelector('#f-fada-teto-recusa')?.textContent).toContain(
      'Teto inválido.',
    );
    expect(passo.tela.querySelector('#f-fada-teto')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('põe as duas causas do campo junto dele e a geral no resumo, sem o título', async () => {
    const { tela, mensagens } = await gravarComRecusa(
      recusaCom([CAUSA_DO_FATOR, OUTRA_CAUSA_DO_FATOR, CAUSA_GERAL]),
    );
    const doFator = tela.querySelector('#f-fada-fator-recusa')?.textContent ?? '';
    expect(doFator).toContain('Fator inválido.');
    expect(doFator).toContain('Fator acima do teto.');
    expect(mensagens.join(' ')).toContain('O processo já foi publicado.');
    expect(mensagens.join(' ')).not.toContain('A configuração do Fator de Atenuação foi recusada.');
  });

  it('tira as recusas dos campos ao reenviar', async () => {
    const passo = await gravarComRecusa(recusaCom([CAUSA_DO_FATOR]));
    const reenvio = passo.componente.persistir();
    passo.fixture.detectChanges();
    expect(passo.tela.querySelector('#f-fada-fator-recusa')).toBeNull();
    passo.controller.expectOne(ROTA_FADA).flush(null, { status: 204, statusText: 'No Content' });
    await reenvio;
  });

  it('mostra uma só vez a mesma causa repetida', async () => {
    const { tela } = await gravarComRecusa(recusaCom([CAUSA_DO_FATOR, CAUSA_DO_FATOR]));

    const texto = tela.querySelector('#f-fada-fator-recusa')?.textContent ?? '';
    expect(texto.split('Fator inválido.').length - 1).toBe(1);
  });
});
