import { computed } from '@angular/core';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { editalEmEnvio } from '../wizard/shared/anexo-edital/etapas-do-envio-do-edital';
import { envioEmAndamento } from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

export function outraAcaoEmAndamento(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
  guardado: DocumentoCorrigidoGuardado,
) {
  return computed(
    () =>
      guardado.lendo() ||
      store.operacaoEmAndamento() ||
      operacoes.aguardaConfirmacao() ||
      leituraPendente(leitura) ||
      envioDeDocumentoEmAndamento(store),
  );
}

function leituraPendente(leitura: RascunhoAbertoService): boolean {
  return leitura.atualizando() || leitura.revisaoDivergente();
}

function envioDeDocumentoEmAndamento(store: ProcessoSeletivoStore): boolean {
  return (
    store.draft().identificacao.uploads.some(editalEmEnvio) ||
    store.draft().publicacao.anexos.some((anexo) => envioEmAndamento(anexo) || anexo.retirando)
  );
}
