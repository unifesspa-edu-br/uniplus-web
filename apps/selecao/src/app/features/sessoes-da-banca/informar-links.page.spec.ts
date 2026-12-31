import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import {
  URL_DA_BANCA,
  acoesDaSessao,
  assentar,
  clicar,
  montar,
  recusar,
  responder,
  responderReleitura,
  sessaoPorVideo,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const ambas = acoesDaSessao({
  informarLinkDaEntrevista: { permitida: true },
  informarLinkDaDiscussao: { permitida: true },
});
const dialogo = 'dialog[open]';

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrir(acoes = ambas): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessaoPorVideo({ acoes })] });
  await clicar(montagem.tela, 'Informar link');
  return montagem;
}

function campo(nome: string): HTMLInputElement {
  const label = [...document.querySelectorAll('label')].find((item) =>
    item.textContent?.includes(nome),
  );
  const input = document.getElementById(label?.htmlFor ?? '') as HTMLInputElement | null;
  if (!input) throw new Error(`Campo ausente: ${nome}`);
  return input;
}

function preencher(nome: string, valor: string): void {
  const input = campo(nome);
  input.value = valor;
  input.dispatchEvent(new Event('input'));
}

function pedido(montagem: Montagem) {
  return montagem.http.expectOne(`${URL_DA_BANCA}/sessoes/s2/links`);
}

describe('informar links da sessão', () => {
  it('não oferece a ação sem permissão', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPorVideo()] });
    expect(texto(montagem.tela)).not.toContain('Informar link');
  });

  it('mostra somente o campo permitido e envia o outro nulo', async () => {
    const montagem = await abrir(acoesDaSessao({ informarLinkDaEntrevista: { permitida: true } }));
    expect(document.querySelectorAll(`${dialogo} input`)).toHaveLength(1);
    preencher('Link da entrevista', 'https://exemplo.test/entrevista');
    await clicar(montagem.tela, 'Informar link', dialogo);
    const requisicao = pedido(montagem);
    expect(requisicao.request.body).toEqual({
      linkDaEntrevista: 'https://exemplo.test/entrevista',
      linkDaDiscussao: null,
    });
    expect(requisicao.request.headers.get('If-Match')).toBe('"3"');
    requisicao.flush({}, { status: 201, statusText: 'Created' });
    await assentar(montagem.tela);
    await responderReleitura(montagem);
  });

  it('leva o foco ao título quando a releitura não permite mais informar links', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPorVideo({ acoes: ambas })] });
    const botao = [...document.querySelectorAll('button')].find((item) =>
      item.textContent?.includes('Informar link'),
    );
    botao?.focus();
    await clicar(montagem.tela, 'Informar link');
    preencher('Link da entrevista', 'https://exemplo.test/entrevista');
    await clicar(montagem.tela, 'Informar link', dialogo);
    pedido(montagem).flush({}, { status: 201, statusText: 'Created' });
    await assentar(montagem.tela);
    await responderReleitura(montagem, { sessoes: [sessaoPorVideo({ acoes: acoesDaSessao() })] });
    expect(texto(montagem.tela)).not.toContain('Informar link');
    expect(document.activeElement).toBe(document.querySelector('h1'));
  });

  it('mostra os dois campos e exige pelo menos um preenchido', async () => {
    const montagem = await abrir();
    expect(document.querySelectorAll(`${dialogo} input`)).toHaveLength(2);
    await clicar(montagem.tela, 'Informar link', dialogo);
    expect(document.querySelector(dialogo)?.textContent).toContain('Informe pelo menos um link.');
    const primeiro = document.querySelector<HTMLInputElement>(`${dialogo} input`);
    expect(document.activeElement).toBe(primeiro);
    expect(primeiro?.getAttribute('aria-invalid')).toBe('true');
    const aviso = primeiro?.getAttribute('aria-describedby')?.split(' ')[0] ?? '';
    expect(document.getElementById(aviso)?.textContent).toContain('Informe pelo menos um link.');
    montagem.http.expectNone(`${URL_DA_BANCA}/sessoes/s2/links`);
  });

  it('mostra somente o campo da discussão quando é a única sala permitida', async () => {
    await abrir(acoesDaSessao({ informarLinkDaDiscussao: { permitida: true } }));
    expect(document.querySelectorAll(`${dialogo} input`)).toHaveLength(1);
    expect(campo('Link da discussão')).toBeTruthy();
  });

  it('envia links iguais e apresenta a recusa geral da API', async () => {
    const montagem = await abrir();
    preencher('Link da entrevista', 'https://exemplo.test/sala');
    preencher('Link da discussão', 'https://exemplo.test/sala');
    await clicar(montagem.tela, 'Informar link', dialogo);
    const requisicao = pedido(montagem);
    expect(requisicao.request.body.linkDaEntrevista).toBe(requisicao.request.body.linkDaDiscussao);
    recusar(requisicao, 422, {
      errors: [{ field: null, code: 'teste.iguais', message: 'As salas são iguais' }],
    });
    await assentar(montagem.tela);
    expect(document.querySelector(dialogo)?.textContent).toContain('As salas são iguais');
  });

  it('mostra as recusas dos dois campos e a recusa geral', async () => {
    const montagem = await abrir();
    preencher('Link da entrevista', 'inválido');
    preencher('Link da discussão', 'inválido');
    await clicar(montagem.tela, 'Informar link', dialogo);
    recusar(pedido(montagem), 422, {
      errors: [
        { field: 'linkDaEntrevista', code: 'teste.entrevista', message: 'Entrevista recusada' },
        { field: 'linkDaDiscussao', code: 'teste.discussao', message: 'Discussão recusada' },
        { field: null, code: 'teste.iguais', message: 'As salas são iguais' },
      ],
    });
    await assentar(montagem.tela);
    const corpo = document.querySelector(dialogo)?.textContent;
    expect(corpo).toContain('Entrevista recusada');
    expect(corpo).toContain('Discussão recusada');
    expect(corpo).toContain('As salas são iguais');
  });

  it('repete a mesma chave após resposta incerta e limpa o campo ao reabrir', async () => {
    const montagem = await abrir();
    preencher('Link da entrevista', 'https://exemplo.test/sala');
    await clicar(montagem.tela, 'Informar link', dialogo);
    const primeiro = pedido(montagem);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Cancelar', dialogo);
    await clicar(montagem.tela, 'Informar link');
    expect(campo('Link da entrevista').value).toBe('');
    await clicar(montagem.tela, 'Repetir envio', dialogo);
    expect(pedido(montagem).request.headers.get('Idempotency-Key')).toBe(chave);
  });

  it('fecha e relê a agenda quando a versão mudou', async () => {
    const montagem = await abrir();
    preencher('Link da discussão', 'https://exemplo.test/sala');
    await clicar(montagem.tela, 'Informar link', dialogo);
    recusar(pedido(montagem), 412);
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('Outra pessoa mudou a sessão');
    await responderReleitura(montagem);
  });
});
