import type { TestRequest } from '@angular/common/http/testing';
import type { Provider } from '@angular/core';
import { ActivatedRoute, convertToParamMap, type ParamMap } from '@angular/router';
import {
  type VotacaoDto,
  FormaDoResultadoCodigo,
  FuncaoNaBancaCodigo,
  SentidoDoMotivoCodigo,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';
import { of, type Observable } from 'rxjs';

import { TelaDoCadastro, URL_DO_CADASTRO, cadastroAberto } from '../cadastro/cadastro.testing';
import { CadastroDaVotacaoPage } from './cadastro-da-votacao.page';

const PRESIDENCIA = {
  lugarId: 'l1',
  funcao: { codigo: FuncaoNaBancaCodigo.PRESIDENCIA, rotulo: 'Presidência' },
  nome: 'Ana Souza',
  souEu: false,
};
const INTEGRANTE = {
  lugarId: 'l2',
  funcao: { codigo: FuncaoNaBancaCodigo.INTEGRANTE, rotulo: 'Integrante' },
  souEu: true,
};

export const VOTACAO_ABERTA: VotacaoDto = {
  numeroDaVotacao: 1,
  situacao: { codigo: SituacaoDaVotacaoCodigo.ABERTA, rotulo: 'Aberta' },
  encerraSozinha: false,
  votosNecessarios: 2,
  votosRegistrados: 1,
  faltam: 1,
  lugares: [PRESIDENCIA, INTEGRANTE],
  minhaParticipacao: {
    podeVotar: true,
    impedimentosDoVoto: [],
    conduz: false,
    podeEncerrar: false,
    impedimentosDoEncerramento: [],
    podeRegistrarParecer: false,
    impedimentosDoParecer: [],
  },
};

export const APURADA: VotacaoDto = {
  ...VOTACAO_ABERTA,
  numeroDaVotacao: 2,
  votacaoAnteriorSemDecisao: 1,
  situacao: { codigo: SituacaoDaVotacaoCodigo.AGUARDA_PARECER, rotulo: 'Aguarda o parecer final' },
  votosRegistrados: 2,
  faltam: 0,
  apuracao: {
    sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
    formaDoResultado: { codigo: FormaDoResultadoCodigo.MAIORIA, rotulo: 'Maioria' },
    favoraveis: 0,
    desfavoraveis: 2,
  },
};

export const APURADA_FAVORAVEL: VotacaoDto = {
  ...APURADA,
  apuracao: {
    sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
    formaDoResultado: { codigo: FormaDoResultadoCodigo.MAIORIA, rotulo: 'Maioria' },
    favoraveis: 2,
    desfavoraveis: 0,
  },
};

/** Como a presidência e o vice recebem a votação decidida: com as observações, sem autoria. */
export const APURADA_PARA_QUEM_CONDUZ: VotacaoDto = {
  ...APURADA,
  observacoes: { favoraveis: [], desfavoraveis: ['Não confere com o documento.'] },
};

export function comParticipacao(
  participacao: Partial<VotacaoDto['minhaParticipacao']>,
  votacao: Partial<VotacaoDto> = {},
): VotacaoDto {
  const minhaParticipacao = { ...VOTACAO_ABERTA.minhaParticipacao, ...participacao };
  return { ...VOTACAO_ABERTA, ...votacao, minhaParticipacao };
}

export const CADASTRO_EM_VOTACAO = cadastroAberto({
  atribuidaAMim: false,
  itensDeConferencia: [{ chave: 'c1', texto: 'Documento legível' }],
});

const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});

/** O cadastro aberto para votação, com as duas leituras que a página faz. */
export class TelaDaVotacao extends TelaDoCadastro<CadastroDaVotacaoPage> {
  constructor(provedores: readonly Provider[] = [], paramMap: Observable<ParamMap> = of(ROTA)) {
    const rota = { provide: ActivatedRoute, useValue: { paramMap } };
    super(CadastroDaVotacaoPage, () => CADASTRO_EM_VOTACAO, [rota, ...provedores]);
  }

  pedidoDaVotacao(): TestRequest {
    return this.http.expectOne(`${URL_DO_CADASTRO}/votacao`);
  }

  async abrirCom(votacao: VotacaoDto, cadastro = CADASTRO_EM_VOTACAO): Promise<void> {
    await this.assentar();
    this.pedidoDaVotacao().flush(votacao);
    await this.responder(cadastro);
  }

  async responderVotacao(votacao: VotacaoDto): Promise<void> {
    this.pedidoDaVotacao().flush(votacao);
    await this.assentar();
  }
}
