import { Injectable, type Signal, inject, signal } from '@angular/core';
import type { FormularioDaConvocacaoDto } from '@uniplus/shared-data/selecao';

import { AtualizacaoDoFormulario } from './atualizacao-do-formulario';
import { EnvioDaConvocacao } from './envio-da-convocacao';
import { GravacaoDaConvocacao } from './gravacao-da-convocacao';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import type { RascunhoNaTela } from './rascunho-na-tela';

/**
 * A releitura na página em que o formulário se preenche: o que a API devolve entra na tela sem apagar o que
 * a pessoa está digitando. Provida pela página.
 */
@Injectable()
export class ReleituraDaConvocacao {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly gravacao = inject(GravacaoDaConvocacao);
  private readonly envio = inject(EnvioDaConvocacao).envio;
  private rascunho: Signal<RascunhoNaTela | null> = signal(null);
  private readonly atualizacao = new AtualizacaoDoFormulario(
    this.gravacao.enviosAceitos,
    (relido) => this.adotar(relido),
  );

  readonly relendo = this.atualizacao.relendo;
  readonly falha = this.atualizacao.falha;
  readonly bloqueada = this.atualizacao.bloqueada;
  readonly faltaRelerOEnvio = this.atualizacao.faltaRelerOEnvio;

  /** Chamar ao construir a página. */
  acompanhar(rascunho: Signal<RascunhoNaTela | null>): void {
    this.rascunho = rascunho;
    this.atualizacao.acompanhar();
  }

  reler(): void {
    this.atualizacao.reler();
  }

  private adotar(relido: FormularioDaConvocacaoDto): void {
    const rascunho = this.rascunho();
    if (rascunho === null) return;
    this.esquecerArquivosJaEnviados(relido);
    // A versão que o próprio envio deixou é o que a pessoa enviou: não há mudança de outra janela a conferir.
    if (relido.eTag === this.gravacao.enviado()?.eTag) return this.leitura.adotarSalvo(relido);
    const avisos = this.leitura.adotarRelido(relido, rascunho.edicao);
    if (avisos !== null) this.gravacao.avisarMudanca(avisos);
  }

  /** Os arquivos guardados na tela eram da mudança que acabou, por um novo envio ou por ser desfeita. */
  private esquecerArquivosJaEnviados({ resumo }: FormularioDaConvocacaoDto): void {
    const haviaMudanca = this.leitura.carregada()?.alteracaoNaoEnviada ?? false;
    if (haviaMudanca && !resumo.alteracaoNaoEnviada) this.envio()?.esquecerOQueFoiEnviado();
  }
}
