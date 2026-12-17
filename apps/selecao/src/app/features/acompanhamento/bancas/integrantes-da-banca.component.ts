import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type {
  ComposicaoDaBancaDto,
  DesignacaoDaComposicaoDto,
  SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { TagComponent, type UiTagVariant } from '@uniplus/shared-ui/components';

import { instanteLegivel } from '../../processo-seletivo/wizard/shared/fuso-institucional';
import { opcoesDeQuemSeSubstitui } from './opcoes-da-substituicao';
import {
  estaEmMontagem,
  integrantesEmOrdem,
  nomeDaDesignacao,
  presidenciaNoMomento,
  quantosEmMontagem,
} from './situacao-da-composicao';

const VARIANTE_DO_ESTADO: Readonly<Record<EstadoDaDesignacaoNaBancaCodigo, UiTagVariant>> = {
  [EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM]: 'warning',
  [EstadoDaDesignacaoNaBancaCodigo.DESIGNADA]: 'success',
  [EstadoDaDesignacaoNaBancaCodigo.REVOGADA]: 'neutral',
};

/**
 * Quem integra a banca e as substituições da presidência, como a API devolve. Mostra o estado
 * de cada pessoa em texto e em etiqueta, nunca só pela cor, e quem preside na hora da consulta.
 */
@Component({
  selector: 'sel-integrantes-da-banca',
  standalone: true,
  imports: [TagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './integrantes-da-banca.component.html',
  styleUrl: './integrantes-da-banca.component.css',
})
export class IntegrantesDaBancaComponent {
  readonly composicao = input.required<ComposicaoDaBancaDto>();
  /** O nome da banca, para o título acessível das tabelas. */
  readonly nomeDaBanca = input.required<string>();
  /** Quem tem a permissão de designar vê as ações que mudam a composição. */
  readonly podeDesignar = input(false);
  /** Uma ação em andamento: as demais esperam. */
  readonly ocupada = input(false);

  readonly incluir = output<void>();
  readonly confirmar = output<void>();
  readonly retirar = output<string>();
  readonly revogar = output<DesignacaoDaComposicaoDto>();
  readonly substituir = output<void>();
  readonly anteciparFim = output<SubstituicaoNaBancaDto>();

  protected readonly integrantes = computed(() => integrantesEmOrdem(this.composicao()));
  protected readonly emMontagem = computed(() => quantosEmMontagem(this.composicao()));
  protected readonly presidencia = computed(() => presidenciaNoMomento(this.composicao()));
  protected readonly substituicoes = computed(() =>
    [...this.composicao().substituicoes].sort(
      (a, b) => Date.parse(a.iniciadaEm) - Date.parse(b.iniciadaEm),
    ),
  );

  protected readonly varianteDoEstado = (codigo: EstadoDaDesignacaoNaBancaCodigo): UiTagVariant =>
    VARIANTE_DO_ESTADO[codigo];
  protected readonly instanteLegivel = instanteLegivel;

  protected readonly podeSubstituir = computed(
    () => opcoesDeQuemSeSubstitui(this.composicao()).length > 0,
  );
  protected readonly estaEmMontagem = estaEmMontagem;
  protected readonly estaDesignada = (designacao: DesignacaoDaComposicaoDto): boolean =>
    designacao.estado.codigo === EstadoDaDesignacaoNaBancaCodigo.DESIGNADA;

  /** A substituição ainda não terminou na hora da consulta, então pode ser encerrada antes. */
  protected aindaNaoTerminou(substituicao: SubstituicaoNaBancaDto): boolean {
    return Date.parse(substituicao.encerradaEm) > Date.parse(this.composicao().consultadaEm);
  }

  protected nomeDe(designacaoId: string): string {
    return nomeDaDesignacao(this.composicao(), designacaoId, 'Pessoa sem nome informado');
  }
}
