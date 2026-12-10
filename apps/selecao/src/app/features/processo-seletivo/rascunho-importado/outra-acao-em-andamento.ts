import { computed } from '@angular/core';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { editalEmEnvio } from '../wizard/shared/anexo-edital/etapas-do-envio-do-edital';
import { envioEmAndamento } from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

export function outraAcaoEmAndamento(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
) {
  return computed(
    () =>
      store.operacaoEmAndamento() ||
      operacoes.aguardaConfirmacao() ||
      leitura.revisaoDivergente() ||
      store.draft().identificacao.uploads.some(editalEmEnvio) ||
      store.draft().publicacao.anexos.some((anexo) => envioEmAndamento(anexo) || anexo.retirando),
  );
}
