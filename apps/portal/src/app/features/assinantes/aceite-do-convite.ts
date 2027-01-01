import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  STATUS_HTTP,
  type ApiResult,
  ehFalhaDoCliente,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';
import {
  ConvitesDeAssinanteApi,
  type ConviteDeAssinanteDto,
} from '@uniplus/shared-data/configuracao';
import {
  esquecerReferencia,
  guardaDeConviteDisponivel,
  referenciaDoConvite,
} from './referencia-do-convite';

/** O convite como a pessoa o vê, com a revisão que o aceite confirma. */
export interface ConviteLido {
  readonly nome: string;
  readonly nomeDaUnidade: string;
  readonly eTag: string;
}

export type SituacaoDoAceite =
  | { readonly tipo: 'carregando' | 'falha' | 'indisponivel' | 'sem-armazenamento' }
  | { readonly tipo: 'convite'; readonly convite: ConviteLido; readonly dadosMudaram: boolean }
  | { readonly tipo: 'aceito'; readonly nomeDaUnidade: string };

const MENSAGEM_DE_FALHA = 'Verifique a sua conexão e tente novamente.';

/** A leitura e o aceite de um convite, na tela em que a pessoa o abriu. */
@Injectable()
export class AceiteDoConvite {
  private readonly api = inject(ConvitesDeAssinanteApi);
  private readonly navegador = inject(DOCUMENT).defaultView as Window;
  private readonly atual = signal<SituacaoDoAceite>({ tipo: 'carregando' });
  private readonly mensagem = signal<string | null>(null);
  private readonly envioSemResposta = signal(false);
  private readonly emLeitura = signal(false);
  private readonly emEnvio = signal(false);
  private readonly referencia = signal<string | null>(null);
  readonly referenciaAtual = this.referencia.asReadonly();
  /** Muda a cada convite aberto: a resposta de um pedido anterior é ignorada. */
  private abertura = 0;
  private dadosMudaram = false;

  readonly situacao = this.atual.asReadonly();
  readonly falha = this.mensagem.asReadonly();
  readonly tituloDaFalha = computed(() =>
    this.envioSemResposta() ? TITULO_SEM_RESPOSTA : 'Não foi possível concluir',
  );
  readonly lendo = this.emLeitura.asReadonly();
  readonly enviando = this.emEnvio.asReadonly();

  /** Começa pelo convite guardado na aba: ao abrir a tela e quando chega um link novo. */
  abrir(): void {
    const referencia = referenciaDoConvite(this.navegador);
    // O mesmo link de novo, com um pedido em curso, não pode liberar um segundo aceite.
    if (referencia === this.referencia() && (this.emLeitura() || this.emEnvio())) return;
    this.referencia.set(referencia);
    this.recomecar();
    if (this.referencia() !== null) this.ler();
    else this.atual.set({ tipo: this.situacaoSemReferencia() });
  }

  ler(): void {
    const referencia = this.referencia();
    if (referencia === null) return;
    const abertura = this.abertura;
    this.emLeitura.set(true);
    this.api.consultar(referencia).subscribe((resposta) => {
      if (abertura !== this.abertura) return;
      this.emLeitura.set(false);
      if (resposta.ok) this.mostrar(resposta.data, resposta.headers.get('ETag') ?? '');
      else this.recusar(referencia, resposta.status);
    });
  }

  aceitar(): void {
    const situacao = this.atual();
    const referencia = this.referencia();
    if (situacao.tipo !== 'convite' || referencia === null || this.emEnvio()) return;
    const abertura = this.abertura;
    this.emEnvio.set(true);
    this.api.aceitar(referencia, situacao.convite.eTag).subscribe((resposta) => {
      if (abertura !== this.abertura) return;
      this.receberAceite(referencia, situacao.convite, resposta);
    });
  }

  private recomecar(): void {
    this.abertura += 1;
    this.dadosMudaram = false;
    this.mensagem.set(null);
    this.emLeitura.set(false);
    this.emEnvio.set(false);
    this.atual.set({ tipo: 'carregando' });
  }

  private situacaoSemReferencia(): 'indisponivel' | 'sem-armazenamento' {
    return guardaDeConviteDisponivel(this.navegador) ? 'indisponivel' : 'sem-armazenamento';
  }

  private mostrar(dto: ConviteDeAssinanteDto, eTag: string): void {
    const convite = { nome: dto.nome, nomeDaUnidade: dto.nomeDaUnidade, eTag };
    this.mensagem.set(null);
    this.emEnvio.set(false);
    this.atual.set({ tipo: 'convite', convite, dadosMudaram: this.dadosMudaram });
  }

  private receberAceite(referencia: string, convite: ConviteLido, resposta: ApiResult<void>): void {
    if (resposta.ok) {
      this.emEnvio.set(false);
      esquecerReferencia(this.navegador, referencia);
      this.atual.set({ tipo: 'aceito', nomeDaUnidade: convite.nomeDaUnidade });
    } else if (resposta.status === STATUS_HTTP.PRECONDICAO_FALHOU) {
      // O envio continua marcado até a releitura, para o botão não sair da tela nem reenviar.
      this.dadosMudaram = true;
      this.ler();
    } else {
      this.recusar(referencia, resposta.status, ehFalhaDoCliente(resposta.problem));
    }
  }

  private recusar(referencia: string, status: number, envioSemResposta = false): void {
    this.emEnvio.set(false);
    if (status === STATUS_HTTP.NAO_ENCONTRADO) {
      esquecerReferencia(this.navegador, referencia);
      this.mensagem.set(null);
      this.atual.set({ tipo: 'indisponivel' });
    } else {
      this.envioSemResposta.set(envioSemResposta);
      this.mensagem.set(MENSAGEM_DE_FALHA);
      this.atual.set({ tipo: 'falha' });
    }
  }
}
