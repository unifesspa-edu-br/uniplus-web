import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { CadastroAbertoDto, VotacaoDto } from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { CADASTRO_EM_VOTACAO, TelaDaVotacao } from './votacao.testing';

export function chaveDe({ request }: TestRequest): string | null {
  return request.context.get(IDEMPOTENCY_KEY_TOKEN);
}

/** A tela da votação nos passos de um envio cuja resposta não chega. */
export class EnvioDaVotacaoNaTela {
  readonly tela = new TelaDaVotacao();
  readonly confirmar = vi
    .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
    .mockReturnValue(false);

  readonly sair = () => this.tela.fixture.componentInstance.confirmarSaida();

  pedidoDe(fim: string): TestRequest {
    return this.tela.http.expectOne(`${URL_DO_CADASTRO}${fim}`);
  }

  async perder(pedido: TestRequest): Promise<void> {
    pedido.error(new ProgressEvent('error'));
    await this.tela.assentar();
  }

  async marcar(seletor: string): Promise<void> {
    this.tela.um<HTMLInputElement>(seletor).click();
    await this.tela.assentar();
  }

  /** A leitura do cadastro e a da votação que atualizam a tela. */
  async reler(votacao: VotacaoDto, cadastro = CADASTRO_EM_VOTACAO): Promise<void> {
    await this.tela.responder(cadastro);
    await this.tela.responderVotacao(votacao);
  }

  /** A consulta da votação, seguida da releitura. */
  async consultaMostra(votacao: VotacaoDto): Promise<void> {
    await this.tela.responderVotacao(votacao);
    await this.reler(votacao);
  }

  /** A consulta do cadastro, seguida da releitura dele e da votação. */
  async consultaDoCadastroMostra(
    cadastro: CadastroAbertoDto,
    votacao: VotacaoDto,
    etag = '"1"',
  ): Promise<void> {
    await this.tela.responder(cadastro, etag);
    await this.tela.responder(cadastro, etag);
    await this.tela.responderVotacao(votacao);
  }
}
