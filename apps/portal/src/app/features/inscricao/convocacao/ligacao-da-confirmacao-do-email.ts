import { Injectable, computed, effect, inject, untracked } from '@angular/core';
import { SituacaoDoPrazoDeEnvioCodigo } from '@uniplus/shared-data/selecao';
import type { IdentificacaoDoFormularioDaConvocacao } from '@uniplus/shared-data/selecao';
import { CONFIRMACAO_DO_EMAIL_NO_FORMULARIO } from '@uniplus/shared-inscricao/formulario';
import { ConfirmacaoDoEmailNoFormularioProvedor } from './confirmacao-do-email-no-formulario.provedor';
import { ConfirmacaoDoEmail } from './confirmacao-do-email';
import { ContagemDaConfirmacaoDoEmail } from './contagem-da-confirmacao-do-email';
import { type ConvocacaoCarregada, LeituraDaConvocacao } from './leitura-da-convocacao';

@Injectable()
export class LigacaoDaConfirmacaoDoEmail {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly estado = inject(ConfirmacaoDoEmail);
  private readonly provedor = inject(ConfirmacaoDoEmailNoFormularioProvedor);
  private ultimaCarga: ConvocacaoCarregada['confirmacaoDoEmail'] | null = null;
  private formulario: ConvocacaoCarregada['formulario'] | null = null;
  private identificacao: IdentificacaoDoFormularioDaConvocacao | null = null;
  readonly avisoDoPrazo = computed(() => {
    const carga = this.leitura.carregada();
    const confirmacao = carga?.confirmacaoDoEmail.confirmacaoDoEmail;
    const endereco = confirmacao && carga?.confirmacaoDoEmail.respostas[confirmacao.dadoCodigo];
    if (
      !carga ||
      !carga.enviado ||
      carga.resumo.situacaoDoPrazo.codigo !== SituacaoDoPrazoDeEnvioCodigo.ENCERRADO ||
      typeof endereco !== 'string' ||
      !endereco
    )
      return null;
    return `E-mail para a entrevista: ${endereco}. O prazo terminou: o endereço não pode mais ser trocado.`;
  });

  constructor() {
    effect(() => {
      const carga = this.leitura.carregada();
      if (!carga) return;
      untracked(() => this.receber(carga));
    });
  }

  private receber(carga: ConvocacaoCarregada): void {
    this.provedor.identificacao.set(carga.identificacao);
    this.provedor.podeEditar.set(carga.aceitaEnvio);
    const primeira = !mesmoFormulario(this.identificacao, carga.identificacao);
    const recomecou = primeira || this.formulario !== carga.formulario;
    if (!recomecou && carga.confirmacaoDoEmail === this.ultimaCarga) return;
    if (recomecou) this.estado.recomecar();
    this.identificacao = carga.identificacao;
    this.formulario = carga.formulario;
    this.ultimaCarga = carga.confirmacaoDoEmail;
    this.atualizarEndereco(carga, recomecou);
  }

  private atualizarEndereco(carga: ConvocacaoCarregada, recomecou: boolean): void {
    const confirmacao = carga.confirmacaoDoEmail.confirmacaoDoEmail;
    const endereco = confirmacao && carga.confirmacaoDoEmail.respostas[confirmacao.dadoCodigo];
    const digitado = this.estado.enderecoDigitado();
    this.estado.receberFormulario(typeof endereco === 'string' ? endereco : '', confirmacao);
    const inicial = enderecoInicialDoFormulario(carga, confirmacao);
    this.estado.enderecoDigitado.set(recomecou ? inicial : digitado);
  }
}

function enderecoInicialDoFormulario(
  carga: ConvocacaoCarregada,
  confirmacao: ConvocacaoCarregada['confirmacaoDoEmail']['confirmacaoDoEmail'],
): string {
  const inicial = confirmacao && carga.formulario.inicial.respostas?.[confirmacao.dadoCodigo];
  return typeof inicial === 'string' ? inicial : '';
}

function mesmoFormulario(
  anterior: IdentificacaoDoFormularioDaConvocacao | null,
  atual: IdentificacaoDoFormularioDaConvocacao,
): boolean {
  return (
    !!anterior &&
    anterior.processoSeletivoId === atual.processoSeletivoId &&
    anterior.convocacaoId === atual.convocacaoId &&
    anterior.formularioCodigo === atual.formularioCodigo
  );
}

export const PROVEDORES_DA_CONFIRMACAO_DO_EMAIL = [
  ConfirmacaoDoEmail,
  ContagemDaConfirmacaoDoEmail,
  ConfirmacaoDoEmailNoFormularioProvedor,
  LigacaoDaConfirmacaoDoEmail,
  {
    provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO,
    useExisting: ConfirmacaoDoEmailNoFormularioProvedor,
  },
];
