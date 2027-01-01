import { computed, inject, Injectable } from '@angular/core';
import { acompanharLeitura } from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { dadosParaGatilho } from '../../shared/gatilho-de-exigencia';
import { tituloDoPasso } from '../../shared/titulo-do-passo';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';

const EFEITO_DA_FALHA =
  'Sem esses dados, um critério que cita um dado do candidato aparece como desconhecido e a gravação do passo é recusada.';
const EFEITO_DA_FALHA_EM_CONSULTA = 'Os critérios que citam um dado aparecem pelo código gravado.';

/**
 * O vocabulário de dados do candidato, como o critério de desempate pode citá-lo.
 *
 * Não inclui dado de domínio dinâmico — modalidade, condição de atendimento —, e isso não é
 * omissão da tela: o comando de desempate resolve o vocabulário sem eles, de modo que citar um
 * aqui seria recusado como dado desconhecido. Oferecê-los daria ao operador uma escolha que a
 * gravação desfaz.
 */
@Injectable()
export class DadosDoDesempate {
  private readonly catalogo = inject(CatalogoDeDados);
  private readonly store = inject(ProcessoSeletivoStore);

  /**
   * Só um catálogo lido permite dizer que um dado saiu dele: enquanto a busca não responde, ou
   * quando falha, o vazio é falta de dado, não ausência do dado.
   */
  readonly lido = computed(() => !this.pendente() && this.falha() === null);

  /**
   * A falha ao buscar o vocabulário, dita na tela em vez de engolida. Sem isto, um 500 passageiro
   * deixava o catálogo vazio para sempre: todo critério por predicado já configurado aparecia como
   * dado fora do cadastro, a validação o recusava, e não havia na tela nem a explicação nem um
   * caminho de volta que não fosse recarregar a página.
   */
  readonly falha = this.catalogo.erro;

  /** Uma busca do vocabulário corre; sobe antes da requisição e cai junto de `falha`. */
  readonly pendente = this.catalogo.carregando;

  /** A falha com o que ela causa no passo, que muda quando o processo está só em consulta. */
  readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const falha = this.falha();
      if (falha === null) return null;
      return `${falha} ${this.store.emConsulta() ? EFEITO_DA_FALHA_EM_CONSULTA : EFEITO_DA_FALHA}`;
    }),
    pendente: this.pendente,
    recarregar: () => this.carregar(),
    destino: tituloDoPasso,
  });

  readonly escolhiveis = computed(() => dadosParaGatilho(this.catalogo.dados()));

  readonly porCodigo = computed(
    () => new Map(this.escolhiveis().map((dado) => [dado.codigo, dado])),
  );

  /** Busca o vocabulário. A tela oferece nova tentativa. */
  carregar(): void {
    this.catalogo.carregar();
  }
}
