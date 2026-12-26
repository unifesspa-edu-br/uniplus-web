import { afterEach, describe, expect, it } from 'vitest';

import { EstadoDaAgenda } from './estado-da-agenda';
import {
  BANCA,
  DUAS_BANCAS,
  ENDERECO,
  abrirAgendamento,
  assentar,
  enviarAgendamento,
  montar,
  pedidoDaLista,
  pedidoDeAgendar,
  pedidoDoResumo,
  preencherPresencial,
  recusar,
  RESUMO,
  sessaoPresencial,
  texto,
} from './sessoes-da-banca.testing';

const ENCERRADA = { ...BANCA, podeAgendar: false, encerrada: true };
const MENSAGEM = 'Esta banca foi encerrada.';

describe('agenda da banca encerrada', () => {
  afterEach(() => document.body.replaceChildren());

  it('diz que foi encerrada, mostra as sessões e não lê quem falta agendar', async () => {
    const montagem = await montar(ENDERECO, [ENCERRADA]);

    pedidoDoResumo(montagem.http).flush(RESUMO);
    pedidoDaLista(montagem.http).flush([sessaoPresencial()]);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain('Banca encerrada');
    expect(texto(montagem.tela)).not.toContain('Agendar sessão');
    expect(texto(montagem.tela)).not.toContain('Primeiro dia em que se pode agendar');
    montagem.http.verify();
  });

  it('continua só para consulta ao voltar, depois de outra banca também se encerrar', async () => {
    const montagem = await montar(ENDERECO, DUAS_BANCAS);
    const estado = () => {
      const elemento = montagem.tela.routeDebugElement;
      if (!elemento) throw new Error('Elemento da rota não encontrado.');
      return elemento.injector.get(EstadoDaAgenda);
    };

    estado().encerrar();
    await montagem.tela.navigateByUrl(ENDERECO.replace('/bancas/b/', '/bancas/b2/'));
    await assentar(montagem.tela);
    estado().encerrar();
    await montagem.tela.navigateByUrl(ENDERECO);
    await assentar(montagem.tela);

    expect(estado().banca()?.encerrada).toBe(true);
    expect(texto(montagem.tela)).not.toContain('Agendar sessão');
  });

  it('encerrada com a tela aberta, a recusa já a deixa só para consulta, sem outra leitura', async () => {
    const montagem = await abrirAgendamento();
    preencherPresencial(montagem);
    await enviarAgendamento(montagem);
    recusar(pedidoDeAgendar(montagem), 409, {
      code: 'uniplus.selecao.cadastro_de_bancas.banca_encerrada',
      detail: MENSAGEM,
    });
    await assentar(montagem.tela);
    pedidoDaLista(montagem.http).flush([sessaoPresencial()]);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain(`O seu pedido não foi salvo ${MENSAGEM}`);
    expect(texto(montagem.tela)).toContain('Banca encerrada');
    expect(texto(montagem.tela)).not.toContain('Agendar sessão');
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.activeElement?.hasAttribute('data-mudou')).toBe(true);
    montagem.http.verify();
  });
});
