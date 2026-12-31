import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';
import {
  URL_DA_BANCA,
  acoesDaSessao,
  assentar,
  celulas,
  clicar,
  montar,
  recusar,
  responder,
  responderReleitura,
  sessaoPorVideo,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const acao = acoesDaSessao({ tentarSalasDeNovo: { permitida: true } });
const botao = 'Tentar as salas de novo';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrir(
  sessao: SessaoAgendadaDto = sessaoPorVideo({ acoes: acao }),
): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessao] });
  return montagem;
}

function pedido(montagem: Montagem) {
  return montagem.http.expectOne(`${URL_DA_BANCA}/sessoes/s2/salas/tentativas`);
}

describe('salas da sessão', () => {
  it.each([
    ['POR_CRIAR', 'criando'],
    ['AGUARDANDO_CONFERENCIA', 'criando'],
    ['CONFIGURANDO', 'criando'],
    ['PRONTA', 'pronta'],
    ['NAO_CRIADA', 'não criada'],
    ['POR_CANCELAR', 'cancelamento pendente'],
    ['CANCELADA', 'cancelada'],
    ['LINK_INFORMADO', 'link informado à mão'],
    ['DESCONHECIDA', 'rótulo da API'],
  ])('mostra a situação %s', async (codigo, esperado) => {
    const sala = { codigo, rotulo: 'rótulo da API' } as NonNullable<
      SessaoAgendadaDto['salaDaEntrevista']
    >;
    const montagem = await abrir(sessaoPorVideo({ salaDaEntrevista: sala, salaDaDiscussao: sala }));
    expect(celulas(montagem.tela, 'Local')[0]).toContain(`Sala da entrevista: ${esperado}`);
    expect(celulas(montagem.tela, 'Local')[0]).toContain(`Sala da discussão: ${esperado}`);
  });

  it.each([
    ['POR_ENVIAR', 'convites por enviar'],
    ['ENVIADOS', 'convites enviados'],
    [
      'ENVIADOS_SEM_TODA_A_BANCA',
      'convites enviados, mas falta o e-mail da Unifesspa de alguém da banca',
    ],
    ['NAO_ENVIADOS', 'convites não enviados'],
    ['DESCONHECIDO', 'rótulo da API'],
  ])('mostra os convites %s na sala pronta', async (codigo, esperado) => {
    const sala = { codigo: 'PRONTA', rotulo: 'Pronta' } as NonNullable<
      SessaoAgendadaDto['salaDaEntrevista']
    >;
    const convites = { codigo, rotulo: 'rótulo da API' } as NonNullable<
      SessaoAgendadaDto['convitesDaEntrevista']
    >;
    const montagem = await abrir(
      sessaoPorVideo({ salaDaEntrevista: sala, convitesDaEntrevista: convites }),
    );
    expect(celulas(montagem.tela, 'Local')[0]).toContain(`Sala da entrevista: pronta, ${esperado}`);
  });

  it('mantém os links quando não há situações', async () => {
    const montagem = await abrir(sessaoPorVideo());
    expect(celulas(montagem.tela, 'Local')[0]).toContain('Link da entrevista: informado');
  });

  it('mostra a ação somente quando permitida', async () => {
    const montagem = await abrir(sessaoPorVideo({ acoes: acao }));
    expect(texto(montagem.tela)).toContain(botao);
    await responderReleituraAposMudanca(montagem);
    expect(texto(montagem.tela)).not.toContain(botao);
  });

  it('envia sem corpo e relê após 204, levando o foco ao título', async () => {
    const montagem = await abrir();
    await clicar(montagem.tela, botao);
    const requisicao = pedido(montagem);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toBeNull();
    expect(requisicao.request.headers.get('If-Match')).toBe('"3"');
    expect(requisicao.request.headers.get('Idempotency-Key')).toBeTruthy();
    requisicao.flush(null, { status: 204, statusText: 'No Content' });
    await assentar(montagem.tela);
    await responderReleitura(montagem, { sessoes: [sessaoPorVideo()] });
    expect(document.activeElement?.tagName).toBe('H1');
  });

  it('repete com a mesma chave quando não há confirmação', async () => {
    const montagem = await abrir();
    await clicar(montagem.tela, botao);
    const primeiro = pedido(montagem);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, botao);
    expect(pedido(montagem).request.headers.get('Idempotency-Key')).toBe(chave);
  });

  it('relê a sessão após 412', async () => {
    const montagem = await abrir();
    await clicar(montagem.tela, botao);
    recusar(pedido(montagem), 412);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('Outra pessoa mudou a sessão');
    await responderReleitura(montagem);
  });

  it('mostra a recusa junto à ação', async () => {
    const montagem = await abrir();
    await clicar(montagem.tela, botao);
    recusar(pedido(montagem), 422);
    await assentar(montagem.tela);
    expect(document.querySelector('sel-acoes-da-sessao')?.textContent).toContain('Recusa do teste');
  });
});

async function responderReleituraAposMudanca(montagem: Montagem): Promise<void> {
  await clicar(montagem.tela, botao);
  pedido(montagem).flush(null, { status: 204, statusText: 'No Content' });
  await assentar(montagem.tela);
  await responderReleitura(montagem, {
    sessoes: [
      sessaoPorVideo({ acoes: acoesDaSessao({ tentarSalasDeNovo: { permitida: false } }) }),
    ],
  });
}
