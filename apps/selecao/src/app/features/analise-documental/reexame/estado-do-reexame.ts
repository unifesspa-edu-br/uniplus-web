import { Injectable, computed, signal } from '@angular/core';
import {
  SituacaoDoDocumentoNoReexameCodigo,
  type PedidoDeReexameDto,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';

import { DecisoesDosDocumentos } from '../../comum-das-bancas/decisoes-dos-documentos';
import type { EscritoPorCopiar } from '../../comum-das-bancas/escritos-por-copiar.component';
import type { ValoresDoDocumento } from '../../comum-das-bancas/formulario-do-documento';
import { retratoDoDocumento } from '../parecer/escolhas-por-enviar';
import { documentosDoReexame, estaPendente, type DocumentoDoReexame } from './documento-do-reexame';

function podeVoltarADecidir({ situacaoDoReexame }: DocumentoDoReexame): boolean {
  const { codigo } = situacaoDoReexame;
  return (
    codigo === SituacaoDoDocumentoNoReexameCodigo.PENDENTE ||
    codigo === SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO
  );
}

function temEscolhaSemTexto(valores: ValoresDoDocumento | undefined): boolean {
  if (!valores) return false;
  return [
    valores.resultado,
    valores.motivoId,
    valores.dataDeEmissao,
    valores.dataDeVencimento,
  ].some((valor) => valor !== '');
}

function escritosDe(
  titulo: string,
  valores: ValoresDoDocumento | undefined,
): readonly EscritoPorCopiar[] {
  if (!valores) return [];
  const texto = valores.texto.trim();
  const emDigitacao = valores.itemEmDigitacao.trim();
  const itens = [...valores.itensDoEdital, ...(emDigitacao === '' ? [] : [emDigitacao])];
  const escritos: EscritoPorCopiar[] = [];
  if (texto !== '') escritos.push({ titulo: `Texto da decisão: ${titulo}`, linhas: [texto] });
  if (itens.length > 0) escritos.push({ titulo: `Itens do edital: ${titulo}`, linhas: itens });
  return escritos;
}

/** O que a pessoa está preenchendo em um reexame. Nada disso vai ao navegador. */
@Injectable()
export class EstadoDoReexame {
  readonly decisoes = new DecisoesDosDocumentos();
  private readonly lido = signal<ReexameAbertoDto | null>(null);
  /** Os documentos já vistos: o texto do que deixar de se decidir continua identificado. */
  private readonly titulos = signal<ReadonlyMap<string, string>>(new Map());
  private enviado: Readonly<Record<string, string>> | null = null;

  private readonly documentos = computed<readonly DocumentoDoReexame[]>(() => {
    const reexame = this.lido();
    return reexame ? documentosDoReexame(reexame) : [];
  });
  readonly pendentes = computed(() => this.documentos().filter(estaPendente));
  readonly emLeitura = computed(() =>
    this.documentos().filter((documento) => !estaPendente(documento)),
  );
  readonly pedido = computed<PedidoDeReexameDto>(() => ({ itens: this.decisoes.itensDoPedido() }));
  /** O que a pessoa digitou em qualquer documento, inclusive no que saiu da tela. */
  readonly escritos = computed(() => this.escritosDe([...this.titulos()]));
  /** O digitado em documento que deixou de estar pendente: o próximo envio não o leva. */
  readonly escritosForaDoEnvio = computed(() => {
    const pendentes = new Set(this.pendentes().map(({ itemId }) => itemId));
    return this.escritosDe([...this.titulos()].filter(([id]) => !pendentes.has(id)));
  });
  readonly temDigitadoPorEnviar = computed(
    () => this.escritos().length > 0 || this.temEscolhaPreenchida(),
  );

  /** Os documentos e os motivos da leitura; o que já estava digitado continua nos campos. */
  sincronizar(reexame: ReexameAbertoDto): void {
    this.lido.set(reexame);
    const documentos = this.documentos();
    this.decisoes.receber(documentos.filter(estaPendente), reexame.motivos);
    const novos = documentos.map(({ itemId, titulo }) => [itemId, titulo] as const);
    this.titulos.update((vistos) => new Map([...vistos, ...novos]));
  }

  /** O que foi registrado deixa de ser alteração por enviar. */
  esvaziar(enviados: readonly string[]): void {
    for (const id of enviados) this.decisoes.campos.controls[id]?.reset();
  }

  /** Guarda o retrato dos campos que o envio leva. */
  guardarEnvio(): void {
    const valores = this.decisoes.campos.getRawValue();
    const itens = this.pedido().itens ?? [];
    this.enviado = Object.fromEntries(
      itens.map(({ itemId }) => [itemId, retratoDoDocumento(valores[itemId])] as const),
    );
  }

  /** Esvazia o que foi registrado com os mesmos campos do envio; o que mudou depois fica. */
  confirmarEnvio(): void {
    const enviado = this.enviado;
    this.enviado = null;
    if (!enviado) return;
    for (const [itemId, retrato] of Object.entries(enviado)) {
      const campos = this.decisoes.campos.controls[itemId];
      if (campos && retratoDoDocumento(campos.getRawValue()) === retrato) campos.reset();
    }
  }

  /** O envio terminou sem registro: o retrato já não serve. */
  descartarEnvio(): void {
    this.enviado = null;
  }

  /** A leitura saiu da tela, mas o digitado continua para copiar. */
  retirarDados(): void {
    this.enviado = null;
    this.lido.set(null);
    this.decisoes.receber([], []);
  }

  /** Começa do zero: o reexame em tela é outro. */
  limpar(): void {
    this.enviado = null;
    this.lido.set(null);
    this.decisoes.limpar();
    this.titulos.set(new Map());
  }

  private escritosDe(documentos: readonly (readonly [string, string])[]) {
    const valores = this.decisoes.valores();
    return documentos.flatMap(([id, titulo]) => escritosDe(titulo, valores[id]));
  }

  private temEscolhaPreenchida(): boolean {
    const valores = this.decisoes.valores();
    return this.documentos()
      .filter(podeVoltarADecidir)
      .some(({ itemId }) => temEscolhaSemTexto(valores[itemId]));
  }
}
