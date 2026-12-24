import { SUBCLASSIFICACOES_DOS_MOTIVOS } from '@uniplus/shared-data/selecao';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  input,
  output,
} from '@angular/core';
import { VOCABULARIO_DE_TIPOS_DE_DECISAO } from '@uniplus/shared-data/configuracao';
import type { MotivoDeDecisaoDto } from '@uniplus/shared-data/selecao';
import { ValorEmConsultaComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { focarAposRenderizarSeSemFoco } from '../foco-apos-renderizar';
import { bloqueioComMotivo } from '../bloqueio-com-motivo';
import { razaoDaEdicaoParada } from '../motivo-da-indisponibilidade/razao-da-edicao-parada';
import type { ModoDaSecao } from '../modo-da-secao';
import type { RecusaDaEscolha } from './escolha-dos-motivos';
import {
  agruparPorTipo,
  tiposEscolhidosNaoDeclarados,
  type GrupoDeMotivos,
  type MotivoOferecido,
} from './grupos-de-motivos';
import { comoMotivoEscolhido, identidadeDoMotivoOferecido } from './motivo-escolhido';
import {
  ehOMesmoMotivo,
  type FaseOuEtapaDoMotivo,
  type IdentidadeDoMotivo,
  type MotivoNoDocumento,
} from './motivo-no-documento';
import type { SituacaoDaLeituraDosMotivos } from './situacao-da-leitura-dos-motivos';
import { detalheDoMotivo, textoDoMotivoLido } from './texto-do-motivo';

/**
 * Os motivos de decisão que uma fase ou etapa escolhe, agrupados por tipo de decisão, com os tipos
 * que ela declara primeiro. Mostra os motivos de todos os tipos e nunca impede escolher o de um
 * tipo não declarado: avisa, sem bloquear. Só apresenta: o que está escolhido vem de quem o usa, e
 * escolher e retirar saem como eventos para ele atualizar o documento.
 */
@Component({
  selector: 'sel-motivos-da-fase-ou-etapa',
  imports: [ValorEmConsultaComponent],
  templateUrl: './motivos-da-fase-ou-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
    .opcoes {
      display: flex;
      flex-direction: column;
    }
    .opcoes .checkbox {
      align-items: flex-start;
    }
    .motivo {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class MotivosDaFaseOuEtapaComponent {
  readonly faseOuEtapa = input.required<FaseOuEtapaDoMotivo>();
  readonly nomeDaFaseOuEtapa = input.required<string>();
  /** Os motivos que esta fase ou etapa já escolheu no documento. */
  readonly escolhidos = input.required<readonly MotivoNoDocumento[]>();
  /** Os motivos do cadastro, de todos os tipos, inclusive os desativados. */
  readonly catalogo = input.required<readonly MotivoDeDecisaoDto[]>();
  /** Falso enquanto o cadastro não foi lido: a tela não afirma então que não há motivo nele. */
  readonly catalogoCarregado = input.required<boolean>();
  readonly tiposDeclarados = input.required<readonly string[]>();
  readonly rotuloDoTipoLido = input.required<(codigo: string) => string>();
  readonly recusas = input<readonly RecusaDaEscolha[]>([]);
  readonly modo = input<ModoDaSecao>('edicao');
  /** Na consulta, se a escolha já chegou: sem ela a tela não afirma que um motivo falta. */
  readonly situacaoDaLeitura = input<SituacaoDaLeituraDosMotivos>('lida');
  /** Os tipos de decisão que têm motivo nas etapas da fase mostrada. */
  readonly tiposComMotivoNasEtapas = input<readonly string[]>([]);
  readonly idDoAvisoDaIndisponibilidade = input<string | null>(null);
  readonly idBase = input.required<string>();
  /** O nível do título na hierarquia de quem mostra a seção: 3 numa seção da fase, 4 dentro de uma etapa. */
  readonly nivelDoTitulo = input<3 | 4>(4);

  readonly escolher = output<MotivoNoDocumento>();
  readonly retirar = output<IdentidadeDoMotivo>();

  private readonly injector = inject(Injector);
  private readonly vocabulario = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  private readonly subclassificacoes = inject(SUBCLASSIFICACOES_DOS_MOTIVOS);
  private readonly nomeDaSubclassificacao = (tipo: string, codigo: string): string =>
    this.subclassificacoes.rotulo(tipo, codigo);
  protected readonly detalheDoMotivo = (motivo: MotivoOferecido): string =>
    detalheDoMotivo(motivo, this.nomeDaSubclassificacao);

  protected readonly emConsulta = computed(() => this.modo() === 'consulta');
  protected readonly bloqueio = bloqueioComMotivo([
    razaoDaEdicaoParada(() => this.modo() === 'bloqueado', this.idDoAvisoDaIndisponibilidade),
  ]);

  /** Os declarados e, na consulta da fase, os que só as etapas dela têm motivo. */
  private readonly tiposMostrados = computed(() => [
    ...new Set([...this.tiposDeclarados(), ...this.tiposComMotivoNasEtapas()]),
  ]);

  private readonly tiposLidos = computed(() => {
    const rotulo = this.rotuloDoTipoLido();
    const codigos = [
      ...this.tiposMostrados(),
      ...this.escolhidos().map((m) => m.tipoDeDecisaoCodigo),
    ];
    const vocabulario = this.vocabulario.itens();
    return [...new Set(codigos)].sort().map((codigo) => ({
      codigo,
      rotulo: rotulo(codigo) || vocabulario.find((tipo) => tipo.codigo === codigo)?.rotulo || '',
    }));
  });
  private readonly tiposDeDecisao = computed(() =>
    this.emConsulta() ? this.tiposLidos() : this.vocabulario.itens(),
  );
  protected readonly parte = computed(() =>
    this.faseOuEtapa().faseChave === undefined ? 'etapa' : 'fase',
  );
  protected readonly identificacaoDaParte = computed(
    () => `da ${this.parte()} ${this.nomeDaFaseOuEtapa()}`,
  );

  /** Na consulta valem as cópias que o documento guarda, nunca o cadastro vivo. */
  protected readonly grupos = computed<readonly GrupoDeMotivos[]>(() =>
    agruparPorTipo(
      this.emConsulta() ? [] : this.catalogo(),
      this.escolhidos(),
      this.tiposMostrados(),
      this.tiposDeDecisao(),
    ),
  );

  private readonly tiposEscolhidosSemDeclaracao = computed(
    () =>
      new Set(
        tiposEscolhidosNaoDeclarados(
          this.escolhidos(),
          this.tiposDeclarados(),
          this.tiposDeDecisao(),
        ),
      ),
  );

  protected readonly textosLidosPorTipo = computed<ReadonlyMap<string, readonly string[]>>(
    () =>
      new Map(
        this.grupos().map((grupo) => [
          grupo.tipoDeDecisaoCodigo,
          grupo.motivos
            .filter((motivo) => motivo.escolhido)
            .map((motivo) => textoDoMotivoLido(motivo, this.nomeDaSubclassificacao)),
        ]),
      ),
  );

  /** O que a consulta escreve no tipo sem motivo nesta fase ou etapa; sem tipo, na seção toda. */
  protected textoSemMotivo(tipo?: string): string {
    if (this.situacaoDaLeitura() === 'falhou') return 'Motivos não carregados';
    if (this.situacaoDaLeitura() === 'lendo') return 'Carregando os motivos';
    const nasEtapas = this.tiposComMotivoNasEtapas();
    const haNasEtapas = tipo === undefined ? nasEtapas.length > 0 : nasEtapas.includes(tipo);
    return haNasEtapas ? 'Motivos escolhidos nas etapas desta fase' : 'Nenhum motivo escolhido';
  }

  protected temEscolhidoSemDeclaracao(grupo: GrupoDeMotivos): boolean {
    return this.tiposEscolhidosSemDeclaracao().has(grupo.tipoDeDecisaoCodigo);
  }

  protected idDoMotivo(motivo: MotivoOferecido): string {
    return `${this.idBase()}-${motivo.tipoDeDecisaoCodigo}-${motivo.codigo}`;
  }

  protected idDaRecusa(motivo: MotivoOferecido): string {
    return `${this.idDoMotivo(motivo)}-recusa`;
  }

  protected idDoAviso(grupo: GrupoDeMotivos): string {
    return `${this.idBase()}-${grupo.tipoDeDecisaoCodigo}-aviso`;
  }

  protected temRecusa(motivo: MotivoOferecido): boolean {
    const identidade = identidadeDoMotivoOferecido(this.faseOuEtapa(), motivo);
    return this.recusas().some((recusa) => ehOMesmoMotivo(recusa.motivoRepetido, identidade));
  }

  protected descritoPor(grupo: GrupoDeMotivos, motivo: MotivoOferecido): string | null {
    return idsDeDescricao(
      this.bloqueio.motivo(),
      grupo.declarado ? null : this.idDoAviso(grupo),
      this.temRecusa(motivo) ? this.idDaRecusa(motivo) : null,
    );
  }

  /**
   * A caixa mostra só o que o documento guarda: depois do evento ela volta ao estado de quem o
   * usa, mesmo que ele não tenha atendido o pedido.
   */
  protected alternar(caixa: HTMLInputElement, motivo: MotivoOferecido): void {
    if (this.bloqueio.bloqueado()) {
      caixa.checked = motivo.escolhido;
      return;
    }
    const identidade = identidadeDoMotivoOferecido(this.faseOuEtapa(), motivo);
    if (motivo.escolhido) this.retirarMotivo(identidade);
    else this.escolher.emit(comoMotivoEscolhido(this.faseOuEtapa(), motivo));
    afterNextRender(() => (caixa.checked = this.estaEscolhido(identidade)), {
      injector: this.injector,
    });
  }

  private retirarMotivo(identidade: IdentidadeDoMotivo): void {
    this.retirar.emit(identidade);
    focarAposRenderizarSeSemFoco(this.injector, `${this.idBase()}-titulo`);
  }

  private estaEscolhido(identidade: IdentidadeDoMotivo): boolean {
    return this.escolhidos().some((escolhido) => ehOMesmoMotivo(escolhido, identidade));
  }
}
