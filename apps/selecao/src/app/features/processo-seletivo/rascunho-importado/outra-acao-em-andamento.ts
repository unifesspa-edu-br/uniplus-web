import { computed } from '@angular/core';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { editalEmEnvio } from '../wizard/shared/anexo-edital/etapas-do-envio-do-edital';
import { envioEmAndamento } from '../wizard/shared/anexos-do-edital/anexos-do-edital';
import { primeiroMotivoAtivo } from '../wizard/shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../wizard/shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

export const MOTIVOS_DA_INDISPONIBILIDADE = {
  emAndamento: TEXTO_DA_ACAO_EM_ANDAMENTO,
  publicacaoAConferir: 'A publicação aguarda confirmação: use «Conferir publicação».',
  revisaoDesatualizada: 'O processo importado mudou: use «Recarregar o processo importado».',
} as const;

function regras(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
  guardado: DocumentoCorrigidoGuardado,
) {
  return [
    regra(
      () => acaoEmCurso(store, leitura, operacoes, guardado),
      MOTIVOS_DA_INDISPONIBILIDADE.emAndamento,
    ),
    regra(() => publicacaoAConferir(operacoes), MOTIVOS_DA_INDISPONIBILIDADE.publicacaoAConferir),
    regra(() => revisaoDesatualizada(leitura), MOTIVOS_DA_INDISPONIBILIDADE.revisaoDesatualizada),
  ];
}

function regra(ativa: () => boolean, valor: string) {
  return { ativa, valor };
}

function publicacaoAConferir(operacoes: OperacoesDePublicacaoDoRascunho): boolean {
  return operacoes.aguardaConfirmacao();
}

function revisaoDesatualizada(leitura: RascunhoAbertoService): boolean {
  return leitura.revisaoDivergente();
}

function acaoEmCurso(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
  guardado: DocumentoCorrigidoGuardado,
): boolean {
  return (
    guardado.lendo() ||
    store.operacaoEmAndamento() ||
    leitura.atualizando() ||
    ['enviando', 'repetindo'].includes(operacoes.envio().tipo) ||
    envioDeDocumentoEmAndamento(store)
  );
}

export function outraAcaoEmAndamento(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
  guardado: DocumentoCorrigidoGuardado,
) {
  const lista = regras(store, leitura, operacoes, guardado);
  return computed(() => lista.some((regra) => regra.ativa()));
}

export function motivoDaIndisponibilidade(
  store: ProcessoSeletivoStore,
  leitura: RascunhoAbertoService,
  operacoes: OperacoesDePublicacaoDoRascunho,
  guardado: DocumentoCorrigidoGuardado,
) {
  const lista = regras(store, leitura, operacoes, guardado);
  return computed<string | null>(() => primeiroMotivoAtivo(lista));
}

function envioDeDocumentoEmAndamento(store: ProcessoSeletivoStore): boolean {
  return (
    store.draft().identificacao.uploads.some(editalEmEnvio) ||
    store.draft().publicacao.anexos.some((anexo) => envioEmAndamento(anexo) || anexo.retirando)
  );
}
