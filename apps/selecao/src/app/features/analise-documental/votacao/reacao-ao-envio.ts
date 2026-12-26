import { inject } from '@angular/core';

import type { EnvioConferido, ResultadoDoEnvio } from '../../comum-das-bancas/envio-conferido';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import {
  providenciaDaRecusa,
  retiradaPelaRecusaDoAto,
  type ProvidenciaDaRecusa,
} from '../cadastro/providencia-da-recusa';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { TABELA_DA_VOTACAO } from './recusas-da-votacao';

export interface AtoAcompanhado<T, R> {
  readonly envio: EnvioConferido<T, R>;
  readonly tituloDaRecusa: string;
  /** O que a tela diz do ato gravado quando o cadastro já saiu dela. */
  readonly gravado: string;
  readonly semAcesso: string;
  /** Trata o que a tela guardava do ato aceito e devolve o aviso a anunciar. */
  readonly aoAceitar: () => string;
  /** O mesmo, quando é a consulta que mostra o ato gravado. */
  readonly aoConfirmar: () => string;
}

interface Contexto {
  readonly cadastro: LeituraDoCadastro;
  readonly votacao: LeituraDaVotacao;
}

/** Depois da retirada, nada se lê de novo: fica só a notícia. */
function concluir({ cadastro, votacao }: Contexto, noticia: string, aviso: () => string): void {
  if (cadastro.retirada()) {
    cadastro.informarNaRetirada(noticia);
    return;
  }
  cadastro.concluirAcao(aviso());
  votacao.reler();
}

function atualizar({ cadastro, votacao }: Contexto): void {
  votacao.reler();
  cadastro.reler();
}

async function conferirAcesso(titulo: string, { cadastro, votacao }: Contexto): Promise<void> {
  if (await cadastro.conferirAcesso(titulo)) votacao.reler();
}

function providenciaDoAto<T, R>({ envio }: AtoAcompanhado<T, R>): ProvidenciaDaRecusa {
  const problema = envio.recusa()?.problema;
  return problema ? providenciaDaRecusa(problema) : 'nenhuma';
}

function tituloDaRecusa<T, R>(ato: AtoAcompanhado<T, R>): string {
  return tituloDoRegistro(ato.envio.podeTerSidoRegistrado(), ato.tituloDaRecusa);
}

function retirar<T, R>(ato: AtoAcompanhado<T, R>, { cadastro }: Contexto): void {
  const problema = ato.envio.recusa()?.problema;
  if (!problema) return;
  cadastro.retirar(retiradaPelaRecusaDoAto(problema, tituloDaRecusa(ato), TABELA_DA_VOTACAO));
}

/**
 * A recusa de um ato pode ser sinal de que a votação mudou: ela é lida de novo, e o cadastro é
 * relido, conferido ou retirado conforme a recusa.
 */
function reagirARecusa<T, R>(ato: AtoAcompanhado<T, R>, contexto: Contexto): void {
  const providencia = providenciaDoAto(ato);
  if (providencia === 'retirar') retirar(ato, contexto);
  else if (providencia === 'conferir') void conferirAcesso(tituloDaRecusa(ato), contexto);
  else {
    contexto.votacao.reler();
    if (providencia === 'reler') contexto.cadastro.reler();
  }
}

/** A consulta não mostrou o ato: a tela passa a mostrar o que vale. */
function atualizarSemRegistro<T, R>(ato: AtoAcompanhado<T, R>, contexto: Contexto): void {
  if (providenciaDoAto(ato) === 'retirar') retirar(ato, contexto);
  else atualizar(contexto);
}

function reagir<T, R>(
  ato: AtoAcompanhado<T, R>,
  contexto: Contexto,
  resultado: ResultadoDoEnvio,
): void {
  if (resultado === 'aceito') concluir(contexto, ato.gravado, ato.aoAceitar);
  else if (resultado === 'registrado') concluir(contexto, ato.gravado, ato.aoConfirmar);
  else if (resultado === 'recusado') reagirARecusa(ato, contexto);
  else if (resultado === 'nao-registrado') atualizarSemRegistro(ato, contexto);
  else if (resultado === 'diferente') atualizar(contexto);
  else if (resultado === 'sem-acesso') contexto.cadastro.informarNaRetirada(ato.semAcesso);
}

/**
 * O que a tela faz com o resultado de cada envio. Chamar na construção de um componente que dure
 * com a página: os formulários saem da tela depois do ato.
 */
export function acompanhamentoDosEnvios() {
  const contexto: Contexto = {
    cadastro: inject(LeituraDoCadastro),
    votacao: inject(LeituraDaVotacao),
  };
  return <T, R>(ato: AtoAcompanhado<T, R>): void =>
    ato.envio.acompanhar((resultado) => reagir(ato, contexto, resultado));
}
