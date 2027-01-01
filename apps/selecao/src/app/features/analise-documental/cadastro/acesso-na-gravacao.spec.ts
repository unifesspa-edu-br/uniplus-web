import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TelaDaGravacao, comItens } from './gravacao-do-rascunho.testing';

describe('acesso após recusa da gravação', () => {
  let tela: TelaDaGravacao;
  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaGravacao();
  });
  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mantém a falha e permite gravar uma nova alteração quando o acesso é confirmado', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.recusar(tela.envio(), 403, {});
    await tela.responder(comItens());
    await tela.aguardarOEnvio();
    tela.semEnvio();
    expect(tela.opcao(0, 0).checked).toBe(true);
    await tela.marcar(1);
    await tela.aguardarOEnvio();
    const envio = tela.envio();
    expect(envio.request.body.marcacoes).toEqual([{ chave: 'c2', resposta: 'ATENDIDO' }]);
    await tela.gravado(envio);
  });

  it('retira o cadastro quando a consulta nega acesso', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.recusar(tela.envio(), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});
    expect(tela.todos('fieldset')).toHaveLength(0);
    expect(tela.texto()).toContain('O que você fez não foi gravado');
  });

  it('mantém o cadastro e não envia enquanto a consulta não responde', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.recusar(tela.envio(), 403, {});
    const consulta = tela.pedidoDoCadastro();
    consulta.error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.marcar(1);
    await tela.aguardarOEnvio();
    tela.semEnvio();
    expect(tela.opcao(0, 0).checked).toBe(true);
  });

  it('retoma após confirmar o acesso sem repetir a alteração recusada', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.recusar(tela.envio(), 403, {});
    tela.pedidoDoCadastro().error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.clicar('Confirmar o acesso de novo');
    await tela.responder(comItens());
    await tela.aguardarOEnvio();
    tela.semEnvio();
    await tela.marcar(1);
    await tela.aguardarOEnvio();
    const envio = tela.envio();
    expect(envio.request.body.marcacoes).toEqual([{ chave: 'c2', resposta: 'ATENDIDO' }]);
    await tela.gravado(envio);
  });

  it('confirmar acesso não libera uma espera pela releitura', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarOEnvio();
    await tela.semResposta(tela.envio());
    const releitura = tela.pedidoDoCadastro();
    void tela.leitura().conferirAcesso();
    await tela.responder(comItens());
    await tela.marcar(1);
    await tela.aguardarOEnvio();
    tela.semEnvio();
    releitura.flush(comItens());
    await tela.assentar();
  });
});
