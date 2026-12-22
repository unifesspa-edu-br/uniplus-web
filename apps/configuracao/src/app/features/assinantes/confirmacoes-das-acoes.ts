import { Observable } from 'rxjs';
import { ApiResult } from '@uniplus/shared-core/http';
import { AssinantesApi } from '@uniplus/shared-data/configuracao';
import type { FraseDaOperacao } from '../../shared/confirmacao-de-remocao';

export type AcaoComConfirmacao = 'desativar' | 'reativar' | 'remover';

export interface Confirmacao {
  readonly titulo: string;
  readonly rotulo: string;
  readonly variante: 'danger' | 'primary';
  readonly fraseDaOperacao: FraseDaOperacao;
  readonly abertura: string;
  readonly mensagem: string;
  /** O que a tela diz depois de feita a ação. */
  readonly feito: string;
  readonly operacao: (
    api: AssinantesApi,
    unidadeId: string,
    assinanteId: string,
    versao: number,
  ) => Observable<ApiResult<unknown>>;
}

/** O que a pessoa confirma antes de cada ação que muda quem pode assinar. */
export const CONFIRMACOES: Readonly<Record<AcaoComConfirmacao, Confirmacao>> = {
  desativar: {
    titulo: 'Desativar assinante',
    rotulo: 'Desativar',
    variante: 'danger',
    fraseDaOperacao: 'Aguarde a desativação terminar.',
    abertura: 'Você vai desativar',
    mensagem:
      'A pessoa não poderá mais ser escolhida como assinante. Os documentos já emitidos não mudam.',
    feito: 'Assinante desativado.',
    operacao: (api, unidadeId, id, versao) => api.desativar(unidadeId, id, versao),
  },
  reativar: {
    titulo: 'Reativar assinante',
    rotulo: 'Reativar',
    variante: 'primary',
    fraseDaOperacao: 'Aguarde a reativação terminar.',
    abertura: 'Você vai reativar',
    mensagem: 'A pessoa recebe um novo convite e precisa aceitar de novo para ser escolhida.',
    feito: 'Assinante reativado. Um novo convite foi enviado.',
    operacao: (api, unidadeId, id, versao) => api.reativar(unidadeId, id, versao),
  },
  remover: {
    titulo: 'Remover assinante',
    rotulo: 'Remover',
    variante: 'danger',
    fraseDaOperacao: 'Aguarde a remoção terminar.',
    abertura: 'Você vai remover',
    mensagem: 'A remoção serve para um cadastro feito por engano.',
    feito: 'Assinante removido.',
    operacao: (api, unidadeId, id, versao) => api.remover(unidadeId, id, versao),
  },
};
