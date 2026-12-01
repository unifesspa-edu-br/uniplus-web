import { Injectable, computed, inject, signal } from '@angular/core';
import { DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import { dadosParaLeitura, resumoDaRegra } from '@uniplus/shared-inscricao/formulario';
import { condicoesDaResposta } from '../../shared/contrato';
import { lerCatalogoDeDados } from './leituras-do-dado';
import { DadosCandidatoStore } from './dados-candidato.store';
import { ID_DAS_REGRAS_DO_DETALHE } from './ids-do-dado';

type RegraPadrao = DadoCandidatoDto['regrasPadrao'][number];

/**
 * Leitura do dado aberto no detalhe. O dado vem da lista, e a releitura depois de uma escrita o
 * atualiza; o catálogo, que nomeia os dados que as regras padrão citam, só é pedido quando o
 * dado aberto tem regra.
 */
@Injectable()
export class DadoDetalheStore {
  private readonly lista = inject(DadosCandidatoStore);

  readonly aberto = signal(false);
  private readonly id = signal<string | null>(null);

  readonly dado = computed(() => this.lista.dadoDe(this.id()));
  private readonly comRegras = computed(
    () => this.aberto() && (this.dado()?.regrasPadrao.length ?? 0) > 0,
  );
  private readonly catalogo = lerCatalogoDeDados(() => this.comRegras(), {
    assunto: 'catálogo de dados',
    consequencia: 'As regras aparecem com os códigos dos dados.',
    destino: () => document.getElementById(ID_DAS_REGRAS_DO_DETALHE),
  });
  /** A falha do catálogo deixa as regras com os códigos no lugar dos nomes; a tela avisa e oferece nova tentativa. */
  readonly leituraDoCatalogo = this.catalogo.leitura;
  private readonly dadosNomeados = computed(() => {
    const catalogo = this.catalogo.itens();
    return catalogo.length === 0 ? null : dadosParaLeitura(catalogo);
  });

  /** As regras padrão em prosa: o valor que contribui e as condições, com os nomes do catálogo quando ele chegou. */
  readonly regrasEmProsa = computed(() => {
    const dado = this.dado();
    return dado === null
      ? []
      : dado.regrasPadrao.map((regra) => this.descricaoDaRegra(dado, regra));
  });

  abrir(dado: DadoCandidatoDto): void {
    this.id.set(dado.id);
    this.aberto.set(true);
  }

  fechar(): void {
    this.aberto.set(false);
  }

  private descricaoDaRegra(dado: DadoCandidatoDto, regra: RegraPadrao): string {
    const valor =
      regra.contribui === null
        ? null
        : (dado.definicao.valores.declarados.find((v) => v.codigo === regra.contribui)?.descricao ??
          regra.contribui);
    const quando = resumoDaRegra(condicoesDaResposta(regra.quando), this.dadosNomeados());
    return `${valor === null ? 'É "sim"' : `Contribui "${valor}"`} quando: ${quando}`;
  }
}
