import { DestroyRef, type Signal, Injectable, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { corpoDaAvaliacao } from './corpo-da-inscricao';
import { EscolhaDoCurso } from './escolha-do-curso';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import { VerificacaoComAAbaVisivel } from './verificacao-com-a-aba-visivel';

/** O que a reavaliação lê dos formulários: as respostas da tela, juntas, e se algum arquivo espera a verificação. */
export interface FormularioParaReavaliar {
  simulacao(): SimulacaoDoFormulario;
  termosAceitosPorFormulario(): ReadonlyMap<string, readonly string[]>;
  haArquivoEmVerificacao(): boolean;
}

/**
 * Quando a avaliação da tela precisa ser pedida de novo sem gravar: as respostas ou o curso mudaram, um
 * arquivo foi enviado ou removido, ou um arquivo espera a verificação. Provida pela página.
 */
@Injectable()
export class ReavaliacaoDaInscricao {
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly escolha = inject(EscolhaDoCurso);
  private readonly gravacao = inject(GravacaoDaInscricao);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  private readonly destroyRef = inject(DestroyRef);

  /** Enquanto um arquivo espera a verificação, a avaliação é pedida de novo até o resultado chegar. */
  private readonly verificacao = new VerificacaoComAAbaVisivel(() => this.consultarVerificacao());
  /** Quantas mudanças do envio a avaliação já levou em conta; o envio nasce sem nenhuma. */
  private mudancasVistas = 0;
  private formulario: Signal<FormularioParaReavaliar | undefined> | null = null;

  /**
   * Passa a acompanhar o formulário da tela. Tem de ser chamado na construção da página, onde o
   * formulário ainda não existe: ele só aparece quando a inscrição termina de carregar.
   */
  acompanhar(formulario: Signal<FormularioParaReavaliar | undefined>): void {
    this.formulario = formulario;
    this.avaliacao.acompanhar(() => this.gravacao.envioDeDocumentos()?.alteracoes() ?? new Map());
    this.verificacao.acompanhar(() => {
      this.avaliacao.respondidas();
      return formulario()?.haArquivoEmVerificacao() ?? false;
    });
    this.reavaliarAoMudarOsDocumentos();
  }

  /**
   * As respostas mudaram. Só consulta se mudou uma de que a avaliação depende; o corpo é montado só
   * nesse caso.
   */
  respostasMudaram(simulacao: SimulacaoDoFormulario): void {
    const inscricao = this.leitura.inscricao();
    if (inscricao) {
      this.avaliacao.respostasMudaram(simulacao, () =>
        corpoDaAvaliacao(inscricao, simulacao, this.escolha.escolhidas()),
      );
    }
  }

  /** A oferta de alguma opção mudou na tela, sem gravar: a avaliação é pedida de novo com as novas. */
  ofertaMudou(): void {
    const inscricao = this.leitura.inscricao();
    const formulario = this.formulario?.();
    if (!inscricao || !formulario) return;
    const ofertas = this.escolha.escolhidas();
    // Lido do formulário na troca: a emissão das mudanças só chega no ciclo seguinte.
    this.avaliacao.ofertaMudou(ofertas.ofertaCursoId, ofertas.ofertaCursoSegundaOpcaoId, () =>
      corpoDaAvaliacao(inscricao, formulario.simulacao(), this.escolha.escolhidas()),
    );
  }

  // Enviar ou remover um arquivo muda a situação dos documentos, que só a API calcula. O envio fica
  // fora do componente do passo, então a reavaliação vem dele, mesmo que a tela tenha mudado de passo.
  private reavaliarAoMudarOsDocumentos(): void {
    effect(() => {
      const mudancas = this.gravacao.envioDeDocumentos()?.mudancas() ?? 0;
      untracked(() => this.aoMudarOsDocumentos(mudancas));
    });
  }

  private aoMudarOsDocumentos(mudancas: number): void {
    if (mudancas === this.mudancasVistas) return;
    this.mudancasVistas = mudancas;
    this.verificacao.recomecar();
    this.gravacao
      .relerARevisao(this.formulario?.())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reavaliarDocumentos());
  }

  /**
   * A consulta da verificação não corre sobre uma gravação ou releitura em andamento: a avaliação da
   * gravação seria descartada pela revisão. Fica para a próxima espera.
   */
  private consultarVerificacao(): void {
    if (this.gravacao.bloqueada()) this.verificacao.adiar();
    else this.reavaliarDocumentos();
  }

  /** Os arquivos enviados mudaram: a avaliação é pedida de novo com as respostas que estão na tela. */
  private reavaliarDocumentos(): void {
    const inscricao = this.leitura.inscricao();
    const formulario = this.formulario?.();
    if (inscricao && formulario) {
      this.avaliacao.reavaliar(() =>
        corpoDaAvaliacao(inscricao, formulario.simulacao(), this.escolha.escolhidas()),
      );
    }
  }
}
