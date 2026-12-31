import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFINIR,
  PRAZO,
  abrir,
  aceitar,
  digitar,
  enviar,
  gravacaoDoPrazo,
  leituraDoPrazo,
  recusar,
  responderSemPrazo,
  rotaDoPrazo,
  valoresDoPrazo,
  type TelaDaManifestacao,
} from './manifestacao-de-interesse.testing';

const FIM_DIGITADO = '2027-02-15T18:00';
const DIGITADO = ['2027-02-10T08:00', FIM_DIGITADO];
const ATE_O_AVISO_MS = 2000;
const GRAVADO = { ...PRAZO, fim: '2027-02-15T21:00:59+00:00' };

describe('conferência do prazo registrado', () => {
  let tela: TelaDaManifestacao;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  const camposBloqueados = (): boolean | undefined =>
    tela.host.querySelector<HTMLFieldSetElement>('form fieldset')?.disabled;
  const aviso = (): string =>
    tela.host.querySelector('ui-conferencia-da-gravacao [role="alert"]')?.textContent ?? '';

  async function demorar(): Promise<void> {
    vi.advanceTimersByTime(ATE_O_AVISO_MS);
    await tela.propagar();
  }

  async function registrarOFim() {
    tela = await abrir({ permissoes: [DEFINIR] });
    await tela.responder(rotaDoPrazo(), PRAZO);
    await digitar(tela, 'fim', FIM_DIGITADO);
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    return leituraDoPrazo(tela);
  }

  it('a consulta que responde logo não mostra o aviso, e os campos seguem bloqueados até ela', async () => {
    const consulta = await registrarOFim();

    expect(aviso()).toBe('');
    expect(tela.texto()).toContain('Aguarde o registro do prazo terminar.');
    expect(camposBloqueados()).toBe(true);

    consulta.flush(GRAVADO);
    await demorar();
    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
  });

  it('sem resposta da consulta, diz o que está conferindo e não libera os campos', async () => {
    await registrarOFim();
    await demorar();

    expect(aviso()).toContain('Conferindo o que foi gravado');
    expect(aviso()).toContain('Aguarde ou peça a conferência de novo.');
    expect(aviso()).not.toContain('o que você preencheu');
    expect(tela.texto()).toContain('Aguarde a conferência do prazo registrado.');
    expect(camposBloqueados()).toBe(true);
    expect(valoresDoPrazo(tela)).toEqual(DIGITADO);
  });

  it('a consulta pedida de novo cancela a anterior e libera os campos com o prazo gravado', async () => {
    const antiga = await registrarOFim();
    await demorar();
    await tela.clicar('Conferir de novo');
    expect(antiga.cancelled).toBe(true);
    expect(camposBloqueados()).toBe(true);
    expect(valoresDoPrazo(tela)).toEqual(DIGITADO);

    await tela.responder(rotaDoPrazo(), GRAVADO);

    expect(camposBloqueados()).toBe(false);
    expect(valoresDoPrazo(tela)).toEqual(DIGITADO);
    expect(aviso()).toBe('');
  });

  it('pode pedir quantas vezes precisar, sem registrar o prazo outra vez', async () => {
    await registrarOFim();
    await demorar();
    await tela.clicar('Conferir de novo');
    const segunda = leituraDoPrazo(tela);
    await tela.clicar('Conferir de novo');

    expect(segunda.cancelled).toBe(true);
    tela.api.expectNone((pedido) => pedido.method === 'PUT');
    await tela.responder(rotaDoPrazo(), GRAVADO);
    expect(camposBloqueados()).toBe(false);
  });

  it('a consulta pedida de novo que falha libera os campos com o que a pessoa preencheu', async () => {
    await registrarOFim();
    await demorar();
    await tela.clicar('Conferir de novo');
    await recusar(tela, leituraDoPrazo(tela), 500, 'uniplus.internal.unexpected');

    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
    expect(valoresDoPrazo(tela)).toEqual(DIGITADO);
    expect(
      tela.host.querySelector('ing-prazo-da-chamada ui-falha-de-leitura')?.textContent,
    ).toContain('Recusa');
  });

  it('no primeiro registro, não diz que o prazo não existe enquanto confere', async () => {
    tela = await abrir({ permissoes: [DEFINIR] });
    await responderSemPrazo(tela);
    await digitar(tela, 'inicio', '2027-02-10T08:00');
    await digitar(tela, 'fim', FIM_DIGITADO);
    await enviar(tela);
    await aceitar(tela, gravacaoDoPrazo(tela));
    leituraDoPrazo(tela);
    expect(tela.texto()).not.toContain('Não encontramos o prazo desta chamada');
    await demorar();

    expect(tela.texto()).not.toContain('Não encontramos o prazo desta chamada');
    await tela.clicar('Conferir de novo');
    await tela.responder(rotaDoPrazo(), GRAVADO);
    expect(valoresDoPrazo(tela)).toEqual(DIGITADO);
  });

  it('ao terminar, leva ao título do prazo o foco que estava no botão', async () => {
    await registrarOFim();
    await demorar();
    const botao = tela.host.querySelector<HTMLButtonElement>('ui-conferencia-da-gravacao button');
    botao?.focus();
    await tela.clicar('Conferir de novo');
    expect(document.activeElement).toBe(botao);

    await tela.responder(rotaDoPrazo(), GRAVADO);

    expect(document.activeElement?.id).toBe('ing-prazo-titulo');
  });
});
