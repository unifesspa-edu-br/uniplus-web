import { PUBLICACAO_DO_RECURSO_DA_ETAPA } from '../../../shared/recusas/nome-do-controle-do-recurso';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { idsDeDescricao } from '@uniplus/shared-utils';

import type { RecursoDaEtapa } from '../../../processo-seletivo.models';
import { algumaBancaEncerraORecurso } from '../../../shared/bancas/lista-de-bancas';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { ParametrosDoRecursoEmConsultaComponent } from '../../../shared/configuracao-do-recurso/parametros-do-recurso-em-consulta.component';
import { ParametrosDoRecursoComponent } from '../../../shared/configuracao-do-recurso/parametros-do-recurso.component';
import { RecusasDaConfiguracaoDoRecursoComponent } from '../../../shared/configuracao-do-recurso/recusas-da-configuracao-do-recurso.component';
import type { AlteracaoDosParametros } from '../../../shared/configuracao-do-recurso/parametros-do-recurso';
import {
  ehParametroDoRecurso,
  type ControleDoRecurso,
} from '../../../shared/recusas/controle-do-recurso';
import { haRecusaAtiva, type RecusaOrdenada } from '../../../shared/recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import { CatalogoDeAtos } from '../catalogos/catalogo-de-atos.service';
import { etapaDoFormulario, type EtapaForm } from '../cronograma-form';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { faltaDaPublicacao } from '../problemas-dos-recursos-da-etapa';
import { ProcedimentosDoRecursoComponent } from '../procedimentos-do-recurso/procedimentos-do-recurso.component';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';
import { RecusasDoServidorNasEtapas } from '../servicos/recusas-do-servidor-nas-etapas.service';
import {
  alvosDaRecusaDaEtapa,
  blocoDasRecusasDoRecursoDaEtapa,
  prefixoDoRecursoDaEtapa,
} from './alvo-da-recusa-da-etapa';

/** O que a tela liga a uma recusa do recurso: um controle dele, ou o recurso inteiro. */
type ControleComRecusa = ControleDoRecurso | 'recurso';

/** A configuração de um recurso da etapa: de onde corre o prazo, os parâmetros e os procedimentos. */
@Component({
  selector: 'sel-configuracao-do-recurso-da-etapa',
  imports: [
    NgTemplateOutlet,
    ParametrosDoRecursoComponent,
    ParametrosDoRecursoEmConsultaComponent,
    ProcedimentosDoRecursoComponent,
    RecusasDaConfiguracaoDoRecursoComponent,
    RecusasDoCampoComponent,
  ],
  templateUrl: './configuracao-do-recurso-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfiguracaoDoRecursoDaEtapaComponent {
  protected readonly publicacaoDoRecurso = PUBLICACAO_DO_RECURSO_DA_ETAPA;
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  readonly recursoDaEtapa = input.required<RecursoDaEtapa>();
  readonly indiceDoRecurso = input.required<number>();
  protected readonly store = inject(ProcessoSeletivoStore);
  protected readonly catalogoDeAtos = inject(CatalogoDeAtos);
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  private readonly recusas = inject(RecusasDoServidorNasEtapas);

  protected readonly formulariosDaFase = computed(() => {
    this.cronograma.versao();
    const fase = this.grupo().controls.faseCodigo.value;
    return this.store
      .draft()
      .formulario.formularios.filter((formulario) => fase !== '' && formulario.faseCodigo === fase)
      .map((formulario) => ({ codigo: formulario.codigo, rotulo: formulario.codigo }));
  });

  protected readonly prefixoDosParametros = computed(() =>
    prefixoDoRecursoDaEtapa(this.indiceDaEtapa(), this.indiceDoRecurso()),
  );

  protected readonly blocoDasRecusas = computed(() =>
    blocoDasRecusasDoRecursoDaEtapa(this.indiceDaEtapa(), this.indiceDoRecurso()),
  );

  /** Todas as recusas ao recurso, na ordem em que se leem. */
  protected readonly recusasDoRecurso = computed(() =>
    this.recusas.recusasDoRecurso(this.grupo(), this.indiceDoRecurso()),
  );

  /** Lido da cópia do tipo que cada banca da etapa guarda, nunca do cadastro vivo. */
  protected readonly encerraNaPrimeiraInstancia = computed(() =>
    algumaBancaEncerraORecurso(this.edicao.bancasDaEtapa(this.grupo())),
  );

  /** As recusas aos parâmetros, cada uma no nome que o componente comum dá ao campo. */
  protected readonly recusasDosParametros = computed<readonly RecusaOrdenada[]>(() =>
    this.recusasDoRecurso().flatMap((recusa) => {
      const campo = recusa.campo.split('.')[2];
      return ehParametroDoRecurso(campo) ? [{ ...recusa, campo }] : [];
    }),
  );

  /** Onde o foco vai para o campo recusado: o mesmo da gravação recusada. */
  protected readonly alvosDoCampo = (campo: string): readonly string[] =>
    alvosDaRecusaDaEtapa(campo, etapaDoFormulario(this.grupo()), this.indiceDaEtapa(), []);

  /** As recusas do servidor a um controle deste recurso, ativas e a conferir, na ordem em que se leem. */
  protected recusasDe(controle: ControleComRecusa): readonly RecusaOrdenada[] {
    const campo = `recursos.${this.indiceDoRecurso()}.${controle}` as const;
    return this.recusas.recusasDoCampo(this.grupo(), campo);
  }

  /** O `id` do bloco das recusas do controle, que o foco da gravação recusada também alcança. */
  protected idDaRecusa(controle: ControleComRecusa): string {
    return `cr-rec-recusa-${controle}-${this.indiceDaEtapa()}-${this.indiceDoRecurso()}`;
  }

  protected invalido(controle: ControleComRecusa): 'true' | null {
    return haRecusaAtiva(this.recusasDe(controle)) ? 'true' : null;
  }

  /** Os `id` que descrevem o controle: o que ele já tinha (`''` não conta) e as recusas dele, só dele. */
  protected descritoPor(controle: ControleComRecusa, ...outros: readonly string[]): string | null {
    const recusa = this.recusasDe(controle).length > 0 ? this.idDaRecusa(controle) : null;
    return idsDeDescricao(...outros, recusa);
  }

  protected alterarParametro(alteracao: AlteracaoDosParametros): void {
    this.edicao.alterarRecursoDaEtapa(this.grupo(), this.indiceDoRecurso(), alteracao);
  }

  /** O que falta na publicação de que o recurso corre, dito no campo antes de qualquer envio. */
  protected readonly faltaDaPublicacao = faltaDaPublicacao;

  protected escolherPublicacao(valor: string): void {
    this.edicao.alterarRecursoDaEtapa(this.grupo(), this.indiceDoRecurso(), {
      campo: 'atoAncoraCodigo',
      valor,
    });
  }

  protected retirarOPrazoDaSegundaInstancia(): void {
    this.edicao.retirarPrazoDaSegundaInstanciaDaEtapa(this.grupo(), this.indiceDoRecurso());
  }
}
