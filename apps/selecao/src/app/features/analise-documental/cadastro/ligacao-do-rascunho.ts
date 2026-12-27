import { effect, untracked } from '@angular/core';

import { mensagensDasRecusas } from '@uniplus/shared-ui/components';
import type { GravacaoDoRascunho, PedidoALeitura } from './gravacao-do-rascunho';
import type { LeituraDoCadastro } from './leitura-do-cadastro';

/**
 * Liga a gravação do rascunho à leitura do cadastro em tela. Chama-se em contexto de injeção, por
 * quem está dentro do cadastro aberto. O pedido da gravação vem antes da entrega da leitura: assim a
 * leitura que ele torna vencida não é entregue.
 */
export function ligarORascunhoALeitura(
  gravacao: GravacaoDoRascunho,
  leitura: LeituraDoCadastro,
): void {
  acompanharAtualizacao(gravacao, leitura);
  effect(() => {
    const pedido = gravacao.pedidoALeitura();
    if (pedido) untracked(() => atender(pedido, leitura));
  });
  entregarAsLeituras(gravacao, leitura);
  pausarDuranteALeitura(gravacao, leitura);
  effect(() => {
    if (leitura.retirada()) untracked(() => gravacao.encerrar());
  });
}

function acompanharAtualizacao(gravacao: GravacaoDoRascunho, leitura: LeituraDoCadastro): void {
  leitura.acompanharGravacao(
    () => gravacao.gravacaoAtual(),
    (cadastro, etag) => {
      const local = leitura.emTela()?.local;
      if (local) gravacao.sincronizar({ local, etag, cadastro });
    },
    () => gravacao.pausarParaAtualizar(),
  );
}

function atender({ providencia, problema }: PedidoALeitura, leitura: LeituraDoCadastro): void {
  if (providencia === 'conferir') void leitura.conferirAcesso('O que você fez não foi gravado');
  else if (providencia === 'reler' || !problema) leitura.reler();
  else {
    const mensagens = mensagensDasRecusas(problema, { prefixos: [], textos: {} });
    leitura.retirar({ titulo: 'O que você fez não foi gravado', mensagens });
  }
}

function entregarAsLeituras(gravacao: GravacaoDoRascunho, leitura: LeituraDoCadastro): void {
  effect(() => {
    const emTela = leitura.emTela();
    if (emTela) untracked(() => gravacao.abrir(emTela));
  });
  effect(() => {
    const cadastro = leitura.carregando() ? null : leitura.cadastro();
    const local = leitura.emTela()?.local;
    const etag = leitura.etag();
    if (cadastro && local) untracked(() => gravacao.sincronizar({ local, etag, cadastro }));
  });
}

function pausarDuranteALeitura(gravacao: GravacaoDoRascunho, leitura: LeituraDoCadastro): void {
  effect(() => {
    const lendo = leitura.carregando();
    untracked(() => gravacao.pausarEnquanto(lendo));
  });
  effect(() => {
    const confirmado = leitura.acessoConfirmado();
    if (confirmado) untracked(() => gravacao.acessoConfirmado(confirmado));
  });
}
