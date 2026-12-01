import { computed, inject, Injectable } from '@angular/core';
import {
  dadosEscolhiveis,
  dadosParaLeitura,
  type DadoEscolhivel,
} from '@uniplus/shared-inscricao/formulario';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { comRotulosDosValores } from '../../../shared/gatilho-de-exigencia';
import { CatalogoDeAtos } from '../../cronograma/catalogos/catalogo-de-atos.service';
import { CatalogoDeDados } from '../../cronograma/catalogos/catalogo-de-dados.service';
import { DADO_DA_EDICAO_DO_ENEM } from '../../classificacao/edicoes-do-enem';
import { GatilhoDasExigenciasStore } from '../documentos/gatilho-das-exigencias.store';
import { MotivosDaFaseStore } from '../motivos/motivos-da-fase.store';

/**
 * O que as listas da regra de homologação oferecem, lido do que o processo declara: as edições do
 * exame da Fórmula, os motivos desfavoráveis que a fase escolheu e os dados do enquadramento.
 * Cada passo da fase tem a sua instância.
 */
@Injectable()
export class OfertasDaHomologacao {
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly catalogoDeAtos = inject(CatalogoDeAtos);
  private readonly catalogoDeDados = inject(CatalogoDeDados);
  private readonly gatilho = inject(GatilhoDasExigenciasStore);
  private readonly motivos = inject(MotivosDaFaseStore);

  /** As edições do exame que o processo declara no passo Fórmula, em texto, na ordem declarada. */
  readonly edicoesDeclaradas = computed(() => this.store.draft().classificacao.edicoesEnem);

  /** Os motivos desfavoráveis que a fase escolheu para a homologação das inscrições. */
  readonly motivosDesfavoraveis = this.motivos.desfavoraveisDaHomologacao;

  /** O nome de cada ato; o ato fora do catálogo aparece pelo código. */
  readonly nomeDoAto = computed(() => {
    const nomes = this.catalogoDeAtos.rotuloDoAto();
    return (codigo: string): string => nomes.get(codigo) ?? codigo;
  });

  /** Os dados que o enquadramento pode citar, com as edições do exame como valores da edição. */
  readonly dadosDoEnquadramento = computed<readonly DadoEscolhivel[]>(() =>
    comRotulosDosValores(
      dadosEscolhiveis(
        this.catalogoDeDados.dados(),
        new Map([
          ...this.gatilho.dominiosDoGatilho(),
          [DADO_DA_EDICAO_DO_ENEM, this.edicoesDeclaradas()],
        ]),
      ),
      this.gatilho.rotulosDoGatilho(),
    ),
  );

  /** Todo dado do catálogo pelo código, para ler a regra gravada mesmo quando cita dado que o editor não oferece. */
  readonly dadosParaLeitura = computed(() => dadosParaLeitura(this.catalogoDeDados.dados()));
}
