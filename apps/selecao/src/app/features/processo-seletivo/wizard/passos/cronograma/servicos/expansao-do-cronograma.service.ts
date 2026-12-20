import {
  afterNextRender,
  effect,
  inject,
  Injectable,
  Injector,
  signal,
  untracked,
} from '@angular/core';

import { primeiroMotivoAtivo } from '../../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { razaoDaEdicaoParada } from '../../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { nomeDoTipoDeDocumento } from '../../../shared/exigencias/nome-do-tipo-de-documento';
import { CatalogoDeDocumentos } from '../catalogos/catalogo-de-documentos.service';
import { FormularioDoCronograma } from './formulario-do-cronograma.service';

/** O que a linha do tempo mostra aberto: fases, etapas e os blocos de dentro de cada etapa. */
@Injectable()
export class ExpansaoDoCronograma {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly cronograma = inject(FormularioDoCronograma);
  private readonly injector = inject(Injector);
  private readonly catalogoDeDocumentos = inject(CatalogoDeDocumentos);

  /**
   * As fases expandidas, por posição na linha do tempo.
   *
   * Todas fechadas ao chegar: o passo se chama linha do tempo, e sete cabeçalhos mostram a
   * linha inteira numa tela só. Abrir é um clique; o que está fechado continua sendo
   * gravado, e a conferência que recusa abre tudo de volta.
   */
  private readonly fasesExpandidas = signal<ReadonlySet<number>>(new Set());

  /**
   * As etapas abertas, por posição no formulário.
   *
   * Fechadas por padrão: cada etapa aberta passa de mil pixels, e a habilitação do certame
   * regional tem oito. Mais de uma pode ficar aberta ao mesmo tempo — comparar duas etapas é
   * pergunta legítima de quem monta o edital, e fechar a anterior a cada clique tiraria isso.
   */
  private readonly etapasAbertas = signal<ReadonlySet<number>>(new Set());

  /**
   * Os blocos abertos dentro de cada etapa, na chave `posição:bloco`.
   *
   * Recolhidos por padrão, como a etapa e a fase: cada prazo recursal declarado ocupa uma
   * grade inteira, e a prova objetiva do certame qualificado abre duas.
   */
  private readonly blocosAbertos = signal<ReadonlySet<string>>(new Set());

  /**
   * A fase cuja remoção espera confirmação — ninguém perde etapa e documento sem ler antes
   * quanto vai junto.
   */
  readonly remocaoAConfirmar = signal<number | null>(null);

  faseExpandida(indice: number): boolean {
    return this.fasesExpandidas().has(indice);
  }

  alternarFase(indice: number): void {
    const abertas = new Set(this.fasesExpandidas());
    if (!abertas.delete(indice)) abertas.add(indice);
    this.fasesExpandidas.set(abertas);
  }

  /** Abre as fases informadas, sem fechar as que já estão abertas. */
  abrirFases(indices: readonly number[]): void {
    this.fasesExpandidas.update((abertas) => new Set([...abertas, ...indices]));
  }

  /** Abre todas — é o que a recusa da conferência faz, para não esconder o erro. */
  expandirTodasAsFases(indices: readonly number[]): void {
    this.fasesExpandidas.set(new Set(indices));
  }

  etapaAberta(posicao: number): boolean {
    return this.etapasAbertas().has(posicao);
  }

  alternarEtapa(posicao: number): void {
    const abertas = new Set(this.etapasAbertas());
    if (!abertas.delete(posicao)) abertas.add(posicao);
    this.etapasAbertas.set(abertas);
  }

  /** Abre as etapas informadas, sem fechar as que já estão abertas. */
  abrirEtapas(posicoes: readonly number[]): void {
    this.etapasAbertas.update((abertas) => new Set([...abertas, ...posicoes]));
  }

  /** Abre o bloco da etapa, sem fechar os que já estão abertos. */
  abrirBloco(posicao: number, bloco: 'recursos' | 'publica'): void {
    this.blocosAbertos.update((abertos) => new Set([...abertos, `${posicao}:${bloco}`]));
  }

  blocoAberto(posicao: number, bloco: 'recursos' | 'publica'): boolean {
    return this.blocosAbertos().has(`${posicao}:${bloco}`);
  }

  alternarBloco(posicao: number, bloco: 'recursos' | 'publica'): void {
    const abertos = new Set(this.blocosAbertos());
    const chave = `${posicao}:${bloco}`;
    if (!abertos.delete(chave)) abertos.add(chave);
    this.blocosAbertos.set(abertos);
  }

  desistirDaRemocao(): void {
    this.remocaoAConfirmar.set(null);
  }

  constructor() {
    effect(() => this.abrirAFaseEmFoco());
  }

  /**
   * Quem chega de uma recusa que cita a fase cai nela: aberta e com o foco no campo da unidade.
   * O foco espera o passo estar visível e a troca de passo devolver o foco ao título.
   */
  private abrirAFaseEmFoco(): void {
    const codigo = this.store.faseEmFoco();
    if (codigo === null || !this.store.cronogramaVisivel()) return;
    const alvo = this.cronograma
      .linhaDoTempo()
      .find((item) => item.grupo.controls.codigo.value === codigo);
    untracked(() => this.store.faseEmFoco.set(null));
    if (alvo !== undefined) untracked(() => this.abrirComFocoNaUnidade(alvo.indice));
  }

  private abrirComFocoNaUnidade(indice: number): void {
    this.abrirFases([indice]);
    afterNextRender(
      () => setTimeout(() => document.getElementById(`cr-unidade-${indice}`)?.focus(), 0),
      { injector: this.injector },
    );
  }

  pedirRemocaoDaFase(indice: number): void {
    if (!this.cronograma.edicaoLiberada()) return;
    // Fase sem nada pendurado não precisa de confirmação: não há o que avisar.
    const dependentes = this.cronograma.dependentesDaFase(indice);
    if (
      dependentes.etapas === 0 &&
      dependentes.documentos === 0 &&
      dependentes.referencias.length === 0
    ) {
      this.remocaoAConfirmar.set(null);
      this.cronograma.removerFase(indice);
      return;
    }
    this.remocaoAConfirmar.set(indice);
  }

  private razoesDaRemocao(indice: number) {
    return [
      razaoDaEdicaoParada(() => !this.cronograma.edicaoLiberada(), this.cronograma.idDoMotivo),
      {
        ativa: () => this.referenciasDaFase(indice).length > 0,
        valor: 'cr-orientacao-remocao-' + indice,
      },
    ];
  }

  bloqueadaARemocao(indice: number): boolean {
    return this.razoesDaRemocao(indice).some((razao) => razao.ativa());
  }

  motivoDaRemocao(indice: number): string | null {
    return primeiroMotivoAtivo(this.razoesDaRemocao(indice));
  }

  confirmarRemocaoDaFase(indice: number): void {
    if (!this.cronograma.edicaoLiberada()) return;
    if (this.cronograma.dependentesDaFase(indice).referencias.length > 0) return;
    this.remocaoAConfirmar.set(null);
    this.cronograma.removerFase(indice);
  }

  referenciasDaFase(indice: number): readonly { nome: string; fase: string }[] {
    return this.cronograma.dependentesDaFase(indice).referencias.map((documento) => ({
      nome: nomeDoTipoDeDocumento(
        this.catalogoDeDocumentos.tipoDocumentoPorId().get(documento.tipoDocumentoId)?.nome,
        documento.tipoDocumentoNome,
      ),
      fase:
        this.cronograma
          .linhaDoTempo()
          .find((fase) => fase.grupo.controls.codigo.value === documento.faseCodigo)?.nome ??
        documento.faseCodigo,
    }));
  }

  /** O que a confirmação enuncia, na língua de quem monta o edital. */
  resumoDaRemocao(indice: number): string {
    const { etapas, documentos } = this.cronograma.dependentesDaFase(indice);
    const partes: string[] = [];
    if (etapas > 0) partes.push(etapas === 1 ? '1 etapa' : `${etapas} etapas`);
    if (documentos > 0) {
      partes.push(documentos === 1 ? '1 documento exigido' : `${documentos} documentos exigidos`);
    }
    return partes.join(' e ');
  }
}
