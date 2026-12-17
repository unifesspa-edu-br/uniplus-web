import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComposicaoDaBancaDto } from '@uniplus/shared-data/selecao';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { TagComponent, type UiTagVariant } from '@uniplus/shared-ui/components';

import { instanteLegivel } from '../../processo-seletivo/wizard/shared/fuso-institucional';
import {
  integrantesEmOrdem,
  nomeDaDesignacao,
  presidenciaNoMomento,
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

  protected readonly integrantes = computed(() => integrantesEmOrdem(this.composicao()));
  protected readonly presidencia = computed(() => presidenciaNoMomento(this.composicao()));
  protected readonly substituicoes = computed(() =>
    [...this.composicao().substituicoes].sort(
      (a, b) => Date.parse(a.iniciadaEm) - Date.parse(b.iniciadaEm),
    ),
  );

  protected readonly varianteDoEstado = (codigo: EstadoDaDesignacaoNaBancaCodigo): UiTagVariant =>
    VARIANTE_DO_ESTADO[codigo];
  protected readonly instanteLegivel = instanteLegivel;

  protected nomeDe(designacaoId: string): string {
    return nomeDaDesignacao(this.composicao(), designacaoId, 'Pessoa sem nome informado');
  }
}
