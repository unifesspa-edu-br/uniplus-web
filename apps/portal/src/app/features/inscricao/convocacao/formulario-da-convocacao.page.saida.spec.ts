import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ABERTO, comEnvio } from './convocacao.testing';
import {
  PaginaDaConvocacao,
  abertoComFamilia,
  semEspacos,
} from './formulario-da-convocacao.page.testing';

describe('sair do formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => pagina.encerrar());

  const confirmarSaida = (): boolean | Promise<boolean> => {
    const resposta = pagina.fixture.componentInstance.confirmarSaida();
    pagina.fixture.detectChanges();
    return resposta;
  };
  const fecharAAba = (): boolean => {
    const evento = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(evento);
    return evento.defaultPrevented;
  };

  it('sem alteração, sai sem perguntar, ainda que o formulário não tenha aberto', () => {
    expect(confirmarSaida()).toBe(true);

    pagina.abrir();

    expect(confirmarSaida()).toBe(true);
    expect(fecharAAba()).toBe(false);
  });

  it('as respostas que vêm da conta não contam como alteração', () => {
    pagina.abrir(abertoComFamilia(1, { respostas: { NOME: 'Nome Antigo' } }));

    expect(confirmarSaida()).toBe(true);
  });

  it('com alteração, pergunta, e continuar mantém o que foi digitado', async () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    const resposta = confirmarSaida();

    expect(semEspacos(pagina.tela.querySelector('dialog'))).toContain('Sair do formulário?');
    pagina.clicar('Continuar no formulário');

    expect(await resposta).toBe(false);
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Nova');
    expect(fecharAAba()).toBe(true);
  });

  it('com alteração numa pessoa da família, sai só depois de confirmar', async () => {
    pagina.abrir();
    pagina.digitar('FAMILIA.um.RENDA', '150');
    const resposta = confirmarSaida();
    pagina.clicar('Sair');

    expect(await resposta).toBe(true);
  });

  it('voltar à resposta gravada desfaz a alteração', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.digitar('ESCOLA', 'Escola Antiga');

    expect(confirmarSaida()).toBe(true);
  });

  it('depois de salvar, só o que mudou desde então pede aviso', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    pagina.responder(
      pagina.salvar(),
      abertoComFamilia(2, { respostas: { ESCOLA: 'Escola Nova' } }),
    );
    expect(fecharAAba()).toBe(false);

    pagina.digitar('ESCOLA', 'Escola Antiga');
    expect(fecharAAba()).toBe(true);
  });

  it('a resposta apagada e salva não conta como alteração', () => {
    pagina.abrir();
    pagina.digitar('ESCOLA', '');
    pagina.digitar('FAMILIA.um.RENDA', '');
    const respostas = { ...abertoComFamilia(2).respostas };
    delete respostas['ESCOLA'];
    const FAMILIA = [
      { id: 'um', respostas: {} },
      { id: 'dois', respostas: { RENDA: 200 } },
    ];
    pagina.responder(pagina.salvar(), {
      ...abertoComFamilia(2, { grupos: { FAMILIA } }),
      respostas,
    });

    expect(fecharAAba()).toBe(false);
  });

  it('enviado com o prazo aberto, a alteração feita também pede aviso', () => {
    pagina.abrir(abertoComFamilia(1, { resumo: comEnvio(ABERTO) }));
    expect(fecharAAba()).toBe(false);

    pagina.digitar('ESCOLA', 'Escola Nova');
    expect(fecharAAba()).toBe(true);
  });
});
