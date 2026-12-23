import { effect, untracked } from '@angular/core';
import type { ProblemDetails } from '@uniplus/shared-core/http';

import { mensagensDasRecusas } from '../../../envio-de-comando/causas-da-recusa';
import type { GravacaoDasMarcacoes } from './gravacao-das-marcacoes';
import type { LeituraDoCadastro } from './leitura-do-cadastro';
import { providenciaDaRecusa } from './providencia-da-recusa';

/**
 * Liga a gravação das marcações à leitura do cadastro em tela. Chama-se em contexto de injeção,
 * por quem está dentro do cadastro aberto.
 */
export function ligarAsMarcacoesALeitura(
  gravacao: GravacaoDasMarcacoes,
  leitura: LeituraDoCadastro,
): void {
  entregarAsLeituras(gravacao, leitura);
  pausarDuranteALeitura(gravacao, leitura);
  effect(() => {
    const problema = gravacao.recusa();
    if (problema) untracked(() => providenciar(problema, gravacao, leitura));
  });
  effect(() => {
    if (leitura.retirada()) untracked(() => gravacao.descartar());
  });
}

function entregarAsLeituras(gravacao: GravacaoDasMarcacoes, leitura: LeituraDoCadastro): void {
  effect(() => {
    const cadastro = leitura.cadastro();
    const local = leitura.emTela()?.local;
    const etag = leitura.etag();
    if (cadastro && local) untracked(() => gravacao.sincronizar({ local, etag, cadastro }));
  });
}

function pausarDuranteALeitura(gravacao: GravacaoDasMarcacoes, leitura: LeituraDoCadastro): void {
  effect(() => {
    const lendo = leitura.carregando();
    untracked(() => gravacao.pausarEnquanto(lendo));
  });
}

/** Recusados os itens, a lista deles pode ter mudado: o cadastro é lido de novo. */
function providenciar(
  problema: ProblemDetails,
  gravacao: GravacaoDasMarcacoes,
  leitura: LeituraDoCadastro,
): void {
  const providencia = providenciaDaRecusa(problema);
  if (providencia === 'retirar') {
    const mensagens = mensagensDasRecusas(problema, { prefixos: [], textos: {} });
    leitura.retirar({ titulo: 'As marcações não foram gravadas', mensagens });
    gravacao.descartar();
  } else if (providencia === 'reler' || problema.status === 422) leitura.reler();
}
