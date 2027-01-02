import { Injectable, computed, inject, signal } from '@angular/core';
import { type ApiResult, ProblemI18nService, motivoDaRecusa } from '@uniplus/shared-core/http';
import {
  type IdentificacaoDoFormularioDaConvocacao,
  SituacaoDoPrazoDeEnvioCodigo,
} from '@uniplus/shared-data/selecao';
import type { ConfirmacaoDoEmailNoFormulario } from '@uniplus/shared-inscricao/formulario';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';
import { LeituraDaConvocacao } from './leitura-da-convocacao';
import { MANUAL_DA_CONTA_GMAIL } from './manual-da-conta-gmail';

@Injectable()
export class ConfirmacaoDoEmailNoFormularioProvedor implements ConfirmacaoDoEmailNoFormulario {
  private readonly estado = inject(ConfirmacaoDoEmail);
  private readonly contagem = inject(ContagemDaConfirmacaoDoEmail);
  private readonly problemas = inject(ProblemI18nService);
  private readonly leitura = inject(LeituraDaConvocacao, { optional: true });
  readonly identificacao = signal<IdentificacaoDoFormularioDaConvocacao | null>(null);
  readonly podeEditar = signal(false);
  readonly resposta = this.estado.resposta;
  readonly confirmado = this.estado.confirmado;
  readonly enderecoDoPedidoCorresponde = computed(() => {
    const endereco = this.resposta()?.ultimoPedido?.endereco;
    return (
      !!endereco &&
      endereco.trim().toLowerCase() === this.estado.enderecoDigitado().trim().toLowerCase()
    );
  });
  readonly segundosParaVencer = this.contagem.segundosParaVencer;
  readonly segundosParaNovoCodigo = this.contagem.segundosParaNovoCodigo;
  readonly anuncio = this.contagem.anuncio;
  readonly manual = computed(() => (this.podeEditar() ? MANUAL_DA_CONTA_GMAIL : null));
  readonly recusasDoPedido = computed(() => this.mensagens(this.estado.recusaDoPedido()));
  readonly recusasDaConfirmacao = computed(() => this.mensagens(this.estado.recusaDaConfirmacao()));
  readonly motivoParaNaoPedir = computed(() => {
    if (this.estado.pedindoCodigo() || this.estado.confirmando())
      return 'Aguarde o pedido terminar.';
    if (!this.podeEditar()) return this.motivoDaImpossibilidade();
    if (!this.estado.enderecoDigitado().trim()) return 'Informe o endereço de e-mail.';
    return '';
  });
  readonly motivoParaNaoConfirmar = computed(() => {
    if (this.estado.pedindoCodigo() || this.estado.confirmando())
      return 'Aguarde o pedido terminar.';
    if (!this.podeEditar()) return this.motivoDaImpossibilidade();
    return '';
  });

  private motivoDaImpossibilidade(): string {
    return this.leitura?.carregada()?.resumo.situacaoDoPrazo.codigo ===
      SituacaoDoPrazoDeEnvioCodigo.ENCERRADO
      ? 'O prazo terminou: o endereço não pode mais ser trocado.'
      : 'O formulário não pode ser alterado neste momento.';
  }

  enderecoAlterado(valor: Parameters<ConfirmacaoDoEmailNoFormulario['enderecoAlterado']>[0]): void {
    const endereco = typeof valor === 'string' ? valor : '';
    if (endereco !== this.estado.enderecoDigitado()) this.estado.recusaDoPedido.set(null);
    this.estado.enderecoDigitado.set(endereco);
  }

  pedirCodigo(): void {
    const identificacao = this.identificacao();
    if (identificacao && !this.motivoParaNaoPedir()) this.estado.pedirCodigo(identificacao);
  }

  confirmar(codigo: string): void {
    const identificacao = this.identificacao();
    if (identificacao && !this.motivoParaNaoConfirmar())
      this.estado.confirmar(identificacao, codigo);
  }

  private mensagens(resultado: ApiResult<unknown> | null): readonly string[] {
    if (!resultado || resultado.ok) return [];
    const problema = resultado.problem;
    const titulo = this.problemas.resolve(problema).title;
    const motivo = motivoDaRecusa(problema);
    const causas = problema.errors?.map((causa) => causa.message) ?? [];
    return [titulo, ...(motivo === titulo ? [] : [motivo]), ...causas];
  }
}
