import type { TestRequest } from '@angular/common/http/testing';
import { passarOTempo } from '@uniplus/shared-testing';

const ERRO_DO_SERVIDOR = {
  type: 'https://erros.uniplus.unifesspa.edu.br/erro-interno',
  title: 'Erro interno',
  status: 500,
  code: 'uniplus.erro.interno',
  detail: 'Falha simulada.',
  traceId: 't1',
};

const RESPOSTA_DE_ERRO = {
  status: 500,
  statusText: 'resposta',
  headers: { 'Content-Type': 'application/problem+json' },
};

/** A falha de um pedido, com o corpo que a API mandaria. */
export function falhar(pedido: TestRequest): void {
  pedido.flush(ERRO_DO_SERVIDOR, RESPOSTA_DE_ERRO);
}

/** O relógio controlado não anda sozinho: avança zero para assentar o que foi pedido. */
export async function avancar(): Promise<void> {
  await passarOTempo(0);
}

export function botaoComTexto(
  tela: { readonly host: HTMLElement },
  texto: string,
): HTMLButtonElement {
  const botao = [...tela.host.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === texto,
  );
  if (!botao) throw new Error(`não há botão "${texto}" na tela`);
  return botao;
}

export function situacaoDaNovaTentativa(tela: { readonly host: HTMLElement }): string {
  const situacoes = [...tela.host.querySelectorAll('ui-situacao-da-nova-tentativa')];
  if (situacoes.length !== 1) throw new Error(`há ${situacoes.length} situações da nova tentativa`);
  return situacoes[0].textContent?.trim() ?? '';
}
