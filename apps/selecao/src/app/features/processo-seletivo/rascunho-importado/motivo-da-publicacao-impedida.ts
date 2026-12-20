import { computed, inject, type Signal } from '@angular/core';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { CatalogoDeFases } from '../wizard/passos/cronograma/catalogos/catalogo-de-fases.service';
import { primeiroMotivoAtivo } from '../wizard/shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { RascunhoAbertoService } from './rascunho-aberto.service';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';

export const ID_DO_MOTIVO_DA_PUBLICACAO = 'motivo-da-publicacao-em-andamento';

export const IDS_DO_MOTIVO_DA_PUBLICACAO = {
  configuracao: 'motivo-publicacao-configuracao',
  revisao: 'motivo-publicacao-revisao',
  catalogo: 'motivo-publicacao-catalogo',
  fases: 'motivo-publicacao-fases',
  confirmacao: 'motivo-publicacao-confirmacao',
} as const;

function razoesDoDocumento(leitura: RascunhoAbertoService, guardado: DocumentoCorrigidoGuardado) {
  return [
    { ativa: () => leitura.atualizando(), valor: ID_DO_MOTIVO_DA_PUBLICACAO },
    { ativa: () => leitura.revisaoDivergente(), valor: IDS_DO_MOTIVO_DA_PUBLICACAO.revisao },
    { ativa: () => guardado.lendo(), valor: ID_DO_MOTIVO_DA_PUBLICACAO },
  ];
}

function razoesDoCatalogo(catalogo: CatalogoDeFases, fasesDesconhecidas: Signal<boolean>) {
  return [
    { ativa: () => catalogo.carregando(), valor: ID_DO_MOTIVO_DA_PUBLICACAO },
    { ativa: () => !!catalogo.erro(), valor: IDS_DO_MOTIVO_DA_PUBLICACAO.catalogo },
    { ativa: fasesDesconhecidas, valor: IDS_DO_MOTIVO_DA_PUBLICACAO.fases },
  ];
}

function razoesDoEnvio(store: ProcessoSeletivoStore, operacoes: OperacoesDePublicacaoDoRascunho) {
  return [
    {
      ativa: () => store.salvando() || operacoes.envio().tipo === 'enviando',
      valor: ID_DO_MOTIVO_DA_PUBLICACAO,
    },
    { ativa: () => operacoes.aguardaConfirmacao(), valor: IDS_DO_MOTIVO_DA_PUBLICACAO.confirmacao },
  ];
}

type Verificacao = Signal<boolean>;

export function motivoDaPublicacaoImpedida(
  esquemasCarregados: Verificacao,
  fasesDesconhecidas: Verificacao,
): Signal<string | null> {
  const razoes = [
    { ativa: () => !esquemasCarregados(), valor: IDS_DO_MOTIVO_DA_PUBLICACAO.configuracao },
    ...razoesDoDocumento(inject(RascunhoAbertoService), inject(DocumentoCorrigidoGuardado)),
    ...razoesDoCatalogo(inject(CatalogoDeFases), fasesDesconhecidas),
    ...razoesDoEnvio(inject(ProcessoSeletivoStore), inject(OperacoesDePublicacaoDoRascunho)),
  ];
  return computed(() => primeiroMotivoAtivo(razoes));
}
