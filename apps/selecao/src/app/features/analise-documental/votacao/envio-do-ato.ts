import { DestroyRef, Injector, inject } from '@angular/core';
import type { EnvioComDesfecho } from '@uniplus/shared-core/http';
import { levarOFocoARecusa } from '@uniplus/shared-ui/components';

import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import {
  providenciaDaRecusa,
  retiradaPelaRecusaDoAto,
  type ProvidenciaDaRecusa,
} from '../cadastro/providencia-da-recusa';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { AtosDaVotacao } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { TABELA_DA_VOTACAO } from './recusas-da-votacao';

export interface AtoDaVotacao<T, R> {
  readonly envio: EnvioComDesfecho<T, R>;
  readonly tituloDaRecusa: string;
  /** Onde estão os avisos que recebem o foco depois de um envio sem êxito. */
  readonly idDaSecao: () => string;
  /** O que fazer com o envio aceito; devolve o aviso a anunciar. */
  readonly aoAceitar: (resposta: R | null) => string;
}

function contextoDoAto() {
  return {
    atos: inject(AtosDaVotacao),
    cadastro: inject(LeituraDoCadastro),
    votacao: inject(LeituraDaVotacao),
    injector: inject(Injector),
    destroyRef: inject(DestroyRef),
  };
}

type ContextoDoAto = ReturnType<typeof contextoDoAto>;

async function conferirAcesso(titulo: string, { cadastro, votacao }: ContextoDoAto) {
  if (await cadastro.conferirAcesso(titulo)) votacao.reler();
}

function acompanharARecusa(
  providencia: ProvidenciaDaRecusa,
  titulo: string,
  contexto: ContextoDoAto,
): void {
  if (providencia === 'conferir') {
    void conferirAcesso(titulo, contexto);
    return;
  }
  contexto.votacao.reler();
  if (providencia === 'reler') contexto.cadastro.reler();
}

/**
 * A recusa de um ato pode ser sinal de que a votação mudou: ela é lida de novo, e o cadastro é
 * relido, conferido ou retirado conforme a recusa. Devolve `false` quando o cadastro saiu da tela.
 */
function reagirARecusa<T, R>(
  { envio, tituloDaRecusa }: AtoDaVotacao<T, R>,
  contexto: ContextoDoAto,
): boolean {
  const problema = envio.recusa()?.problema;
  const providencia = problema ? providenciaDaRecusa(problema) : 'nenhuma';
  const titulo = tituloDoRegistro(envio.semDesfecho(), tituloDaRecusa);
  if (problema && providencia === 'retirar') {
    contexto.cadastro.retirar(retiradaPelaRecusaDoAto(problema, titulo, TABELA_DA_VOTACAO));
    return false;
  }
  acompanharARecusa(providencia, titulo, contexto);
  return true;
}

/** Envia e trata o desfecho; devolve `true` quando há um aviso a que levar o foco. */
async function enviarOAto<T, R>(
  ato: AtoDaVotacao<T, R>,
  contexto: ContextoDoAto,
  comando: T,
): Promise<boolean> {
  contexto.atos.descartarAsRecusasAlemDe(ato.envio);
  const desfecho = await ato.envio.enviar(comando);
  if (desfecho === null) return false;
  if (desfecho === 'sem-confirmacao') return true;
  if (desfecho === 'recusado') return reagirARecusa(ato, contexto);
  contexto.cadastro.concluirAcao(ato.aoAceitar(ato.envio.resposta()));
  contexto.votacao.reler();
  return false;
}

/**
 * O envio de um ato da votação, igual para voto, encerramento e parecer. Chamar na construção do
 * componente. O formulário pode sair da tela durante o envio: o desfecho vale mesmo assim, e só o
 * foco deixa de ser movido.
 */
export function envioDoAto<T, R>(ato: AtoDaVotacao<T, R>) {
  const contexto = contextoDoAto();
  const focarOAviso = (): void => {
    if (!contexto.destroyRef.destroyed) levarOFocoARecusa(contexto.injector, ato.idDaSecao());
  };
  const enviar = async (comando: T): Promise<void> => {
    if (await enviarOAto(ato, contexto, comando)) focarOAviso();
  };
  return { enviar, focarOAviso };
}
