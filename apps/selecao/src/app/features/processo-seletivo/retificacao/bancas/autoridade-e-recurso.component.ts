import { RegraDeDivisaoDeVotos } from '@uniplus/shared-data/selecao';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoEtapa,
  DocumentoDaConfiguracaoPublicacaoPrevista,
  FormaDeAberturaDoRecurso,
} from '@uniplus/shared-data/selecao';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { PublicacaoDaRetificacao } from '../publicacao-da-retificacao';
import { RecusasDoCampoComponent } from '../../wizard/shared/recusas/recusas-do-campo.component';
import { recusasDaAutoridade } from './recusas-da-autoridade';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { naFase } from '../../wizard/documento/edicoes/fases-do-cronograma.edicao';
import { naEtapa } from '../../wizard/documento/edicoes/na-etapa';
import {
  alterarParametrosDoRecursoDaEtapa,
  alterarParametrosDoRecursoDaFase,
} from '../../wizard/documento/edicoes/bancas.edicao';
import {
  definirBancaResponsavelDaPublicacaoPrevista,
  definirBancasQuePublicamNaPublicacaoPrevista,
  definirFormaDeAberturaDoRecursoDaEtapa,
  definirFormaDeAberturaDoRecursoDaFase,
  definirRegraDeDivisaoDeVotosDaEtapa,
} from '../../wizard/documento/edicoes/autoridade-e-recurso.edicao';

type Fase = NonNullable<NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']>[number];
type Publicacao = DocumentoDaConfiguracaoPublicacaoPrevista;
type Alteracao = (publicacao: Publicacao) => Publicacao;

@Component({
  selector: 'sel-autoridade-e-recurso',
  imports: [NgTemplateOutlet, RecusasDoCampoComponent],
  templateUrl: './autoridade-e-recurso.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutoridadeERecursoComponent {
  readonly fase = input<Fase>();
  readonly etapa = input<DocumentoDaConfiguracaoEtapa>();
  readonly idBase = input.required<string>();
  readonly desabilitado = input(false);
  private readonly edicao = inject(RetificacaoEmEdicao);
  private readonly catalogo = inject(CatalogoDeBancas, { optional: true });
  private readonly publicacao = inject(PublicacaoDaRetificacao, { optional: true });

  protected publicacoes(): readonly Publicacao[] {
    return this.fase()?.publicacoesPrevistas ?? this.etapa()?.publicacoesPrevistas ?? [];
  }
  protected bancas() {
    return this.fase()?.bancasRequeridas ?? this.etapa()?.bancas ?? [];
  }
  protected nome(chave: string): string {
    const banca = this.bancas().find((item) => item.chave === chave);
    if (!banca) return 'Banca retirada';
    return (
      banca.tipoBancaNome ??
      this.catalogo?.bancas().find((item) => item.codigo.codigo === banca.tipoBancaCodigo)?.codigo
        .rotulo ??
      'Banca sem nome'
    );
  }
  protected modo(publicacao: Publicacao): string {
    if (publicacao.bancasQuePublicamChaves !== undefined) return 'varias';
    return publicacao.bancaResponsavelChave ? 'uma' : 'nenhuma';
  }
  protected escolherModo(posicao: number, modo: string): void {
    if (modo === 'varias') {
      this.editarPublicacao(posicao, (item) =>
        definirBancasQuePublicamNaPublicacaoPrevista(item, []),
      );
      return;
    }
    this.editarPublicacao(posicao, (item) =>
      definirBancaResponsavelDaPublicacaoPrevista(
        definirBancasQuePublicamNaPublicacaoPrevista(item, undefined),
        undefined,
      ),
    );
  }
  protected responsavel(posicao: number, chave: string): void {
    if (!chave) return this.escolherModo(posicao, 'nenhuma');
    this.editarPublicacao(posicao, (item) =>
      definirBancaResponsavelDaPublicacaoPrevista(item, chave || undefined),
    );
  }
  protected varias(posicao: number, chave: string, marcada: boolean): void {
    this.editarPublicacao(posicao, (item) => {
      const atuais = item.bancasQuePublicamChaves ?? [];
      return definirBancasQuePublicamNaPublicacaoPrevista(
        item,
        marcada ? [...atuais, chave] : atuais.filter((atual) => atual !== chave),
      );
    });
  }
  protected chaves(publicacao: Publicacao): readonly string[] {
    return [
      ...new Set([
        ...this.bancas().map((banca) => banca.chave),
        ...(publicacao.bancasQuePublicamChaves ?? []),
      ]),
    ];
  }
  private editarPublicacao(posicao: number, alterar: Alteracao): void {
    if (this.desabilitado()) return;
    const fase = this.fase();
    const etapa = this.etapa();
    this.edicao.aplicar((documento) =>
      fase
        ? naFase(documento, fase.chave, (item) => alterarPublicacoes(item, posicao, alterar))
        : etapa
          ? naEtapa(documento, etapa.chave, (item) => alterarPublicacoes(item, posicao, alterar))
          : documento,
    );
  }
  protected aberturaLegada(valor: string | undefined): boolean {
    return valor === 'RESULTADO_POR_BANCA';
  }
  protected abertura(posicao: number, valor: string): void {
    if (this.desabilitado()) return;
    const forma = (valor || undefined) as FormaDeAberturaDoRecurso | undefined;
    const fase = this.fase();
    const etapa = this.etapa();
    this.edicao.aplicar((documento) =>
      fase
        ? alterarParametrosDoRecursoDaFase(documento, fase.chave, (regra) =>
            definirFormaDeAberturaDoRecursoDaFase(regra, forma),
          )
        : this.aberturaDaEtapa(documento, etapa?.chave, posicao, forma),
    );
  }
  private aberturaDaEtapa(
    documento: DocumentoDaConfiguracao,
    chave: string | undefined,
    posicao: number,
    forma: FormaDeAberturaDoRecurso | undefined,
  ): DocumentoDaConfiguracao {
    return chave
      ? alterarParametrosDoRecursoDaEtapa(documento, chave, posicao, (recurso) =>
          definirFormaDeAberturaDoRecursoDaEtapa(recurso, forma),
        )
      : documento;
  }
  protected recusas(campo: string, posicao = 0) {
    const fase = this.fase();
    const etapa = this.etapa();
    const destino = {
      tipo: fase ? ('fase' as const) : ('etapa' as const),
      chave: fase?.chave ?? etapa?.chave ?? '',
      campo,
      posicao,
    };
    return recusasDaAutoridade(
      this.publicacao?.recusas() ?? [],
      this.publicacao?.documentoDasRecusas(),
      destino,
    );
  }
  protected valor(evento: Event): string {
    return (evento.target as HTMLSelectElement).value;
  }
  protected marcada(evento: Event): boolean {
    return (evento.target as HTMLInputElement).checked;
  }
  protected divisao(valor: string): void {
    const etapa = this.etapa();
    if (this.desabilitado() || !etapa) return;
    this.edicao.aplicar((documento) =>
      definirRegraDeDivisaoDeVotosDaEtapa(
        documento,
        etapa.chave,
        valor ? RegraDeDivisaoDeVotos.RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA : undefined,
      ),
    );
  }
}

function alterarPublicacoes<T extends { readonly publicacoesPrevistas?: readonly Publicacao[] }>(
  item: T,
  posicao: number,
  alterar: Alteracao,
): T {
  return {
    ...item,
    publicacoesPrevistas: item.publicacoesPrevistas?.map((publicacao, indice) =>
      indice === posicao ? alterar(publicacao) : publicacao,
    ),
  };
}
