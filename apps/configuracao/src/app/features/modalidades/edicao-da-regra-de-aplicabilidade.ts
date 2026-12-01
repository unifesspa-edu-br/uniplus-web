import { Injectable, computed, inject, signal } from '@angular/core';
import { OperadorCodigo, type ModalidadeDto } from '@uniplus/shared-data/configuracao';
import {
  descreverAlternativas,
  dadosParaLeitura,
  paraClausulasDoWire,
  problemaDaCondicao,
  type ClausulasNoWire,
  type CondicaoEmClausula,
} from '@uniplus/shared-inscricao/formulario';
import { acompanharCatalogo } from '@uniplus/shared-ui/components';

import { condicoesDaResposta, predicadoDoPedido } from '../../shared/contrato';
import { ModalidadeFormStore } from './modalidade-form.store';
import { dadosDaRegraDeAplicabilidade } from './regra-de-aplicabilidade';

/** A regra de aplicabilidade em edição: as condições, o que as impede de ser gravadas e as recusas da API. */
@Injectable()
export class EdicaoDaRegraDeAplicabilidade {
  private readonly store = inject(ModalidadeFormStore);
  private readonly catalogo = this.store.catalogo;

  /** Sem condição, a modalidade vale para todos os candidatos. */
  readonly condicoes = signal<readonly CondicaoEmClausula[]>([]);
  /** O que impede cada condição de ser gravada, pela posição dela na regra. */
  readonly errosDasCondicoes = signal<Readonly<Record<number, string>>>({});
  /** As recusas da API à regra. */
  readonly recusas = signal<readonly string[]>([]);
  /** A modalidade do catálogo legal fixo tem a regra fixada em lei. */
  readonly fixadaEmLei = signal(false);

  /** Os dados que a regra salva cita, que o editor continua oferecendo mesmo desativados. */
  private readonly dadosJaCitados = signal<ReadonlySet<string>>(new Set());

  /** O catálogo de dados chegou; falha e espera têm o aviso da leitura. */
  readonly catalogoCarregado = computed(() => this.store.dados() !== null);
  readonly leituraDoCatalogo = acompanharCatalogo({
    assunto: 'catálogo de dados',
    falha: computed(() =>
      this.store.catalogoComErro()
        ? 'Sem o catálogo, a regra de aplicabilidade não pode ser lida nem escrita.'
        : null,
    ),
    pendente: this.catalogo.isLoading,
    recarregar: () => this.catalogo.reload(),
    destino: () => document.getElementById('cfg-mod-regra'),
  });
  readonly dados = computed(() =>
    dadosDaRegraDeAplicabilidade(this.store.dados() ?? [], this.dadosJaCitados()),
  );
  private readonly dadosPorCodigo = computed(() => dadosParaLeitura(this.store.dados() ?? []));
  readonly leitura = computed(() => descreverAlternativas(this.condicoes(), this.dadosPorCodigo()));

  carregar(dto: ModalidadeDto): void {
    const condicoes = condicoesDaResposta(dto.regraDeAplicabilidade);
    this.condicoes.set(condicoes);
    this.fixadaEmLei.set(dto.legalFixa);
    this.dadosJaCitados.set(new Set(condicoes.map((condicao) => condicao.dado)));
  }

  trocar(condicoes: readonly CondicaoEmClausula[]): void {
    this.condicoes.set(condicoes);
    this.errosDasCondicoes.set({});
    this.recusas.set([]);
  }

  paraOContrato(): ClausulasNoWire<OperadorCodigo> {
    return predicadoDoPedido(paraClausulasDoWire(this.condicoes()));
  }

  /**
   * Confere cada condição antes de enviar, como o editor de regras padrão: a API recusaria a
   * condição sem valor ou fora do domínio, e a recusa no campo da regra não diria qual delas.
   * A regra fixada em lei não passa pelo editor e segue como veio; sem o catálogo, a tela não
   * tem contra o que conferir e a palavra fica com a API.
   */
  conferir(): boolean {
    if (this.fixadaEmLei() || this.store.dados() === null) return true;
    const dados = new Map(this.dados().map((dado) => [dado.codigo, dado]));
    const erros: Record<number, string> = {};
    this.condicoes().forEach((condicao, indice) => {
      const problema = problemaDaCondicao(condicao, dados);
      if (problema !== null) erros[indice] = problema;
    });
    this.errosDasCondicoes.set(erros);
    return Object.keys(erros).length === 0;
  }
}
