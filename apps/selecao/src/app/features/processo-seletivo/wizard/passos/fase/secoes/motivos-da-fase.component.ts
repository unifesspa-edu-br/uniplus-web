import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  computed,
  inject,
  input,
} from '@angular/core';
import {
  ConferenciaDaGravacaoComponent,
  FalhaDeLeituraComponent,
  RecusaDoCampoComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { rotuloDoTipoDeDecisaoLido } from '../../../shared/hidratacao/rotulo-do-tipo-de-decisao-lido';
import {
  focarAposRenderizarSeSemFoco,
  migrarFocoAposRenderizar,
} from '../../../shared/foco-apos-renderizar';
import type {
  IdentidadeDoMotivo,
  MotivoNoDocumento,
} from '../../../shared/motivos/motivo-no-documento';
import { MotivosDaFaseOuEtapaComponent } from '../../../shared/motivos/motivos-da-fase-ou-etapa.component';
import { MotivoDaIndisponibilidadeComponent } from '../../../shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../../../shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { FaseEmEdicao } from '../fase-em-edicao';
import { MotivosDaFaseStore } from '../motivos/motivos-da-fase.store';
import { tiposComMotivoNasEtapas } from '../motivos/motivos-escolhidos-da-fase';
import { MotivosEscolhidosPeloProcesso } from '../../cronograma/servicos/motivos-escolhidos-pelo-processo.service';

/**
 * Os motivos de decisão que a fase escolhe. Repassa ao componente comum o que o servidor tem e
 * grava cada escolha na hora, pela `MotivosDaFaseStore`, que o passo da fase fornece: a lista
 * mostrada é a do servidor, e a fase precisa estar gravada no cronograma para escolher.
 */
@Component({
  selector: 'sel-motivos-da-fase',
  imports: [
    ConferenciaDaGravacaoComponent,
    FalhaDeLeituraComponent,
    MotivosDaFaseOuEtapaComponent,
    RecusaDoCampoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  templateUrl: './motivos-da-fase.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class MotivosDaFaseComponent {
  protected readonly motivos = inject(MotivosDaFaseStore);
  private readonly store = inject(ProcessoSeletivoStore);
  private readonly doProcesso = inject(MotivosEscolhidosPeloProcesso);
  /** As etapas da fase mostrada, para dizer quando os motivos estão nelas. */
  readonly idsDasEtapas = input<readonly string[]>([]);
  private readonly faseEmEdicao = inject(FaseEmEdicao);
  private readonly espelho = this.faseEmEdicao.espelho;
  private readonly injector = inject(Injector);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly faseOuEtapa = computed(() => ({ faseChave: this.faseEmEdicao.faseAberta() }));
  protected readonly rotuloDoTipoLido = computed(() =>
    rotuloDoTipoDeDecisaoLido(this.store.remoteSnapshot()),
  );
  protected readonly nomeDaFase = this.faseEmEdicao.nomeDaFaseAberta;
  protected readonly idBase = this.motivos.idBase;
  protected readonly textoDaAcaoEmAndamento = TEXTO_DA_ACAO_EM_ANDAMENTO;

  protected readonly emConsulta = computed(() => this.motivos.modo() === 'consulta');
  protected readonly situacaoDaLeitura = computed(() =>
    this.emConsulta() ? this.doProcesso.situacao() : 'lida',
  );
  protected readonly tiposComMotivoNasEtapas = computed(() =>
    tiposComMotivoNasEtapas(this.doProcesso.escolha(), this.idsDasEtapas()),
  );

  protected readonly aguardaOCronograma = computed(
    () => !this.emConsulta() && !this.motivos.faseGravada(),
  );

  /** Os tipos de decisão que a fase declara agora no formulário, ainda que não gravados. */
  protected readonly tiposDeclarados = computed(() => {
    this.espelho.versao();
    return this.espelho.formulario()?.controls.tiposDeDecisao.value ?? [];
  });

  protected readonly titulo = () =>
    this.elemento.nativeElement.querySelector<HTMLElement>('[tabindex="-1"]');

  protected readonly leitura = acompanharLeitura({
    falha: this.motivos.falhaDeLeitura,
    pendente: this.motivos.lendo,
    recarregar: () => void this.motivos.tentarALeitura(),
    destino: this.titulo,
  });

  protected async escolher(motivo: MotivoNoDocumento): Promise<void> {
    await this.motivos.escolher(motivo);
    this.devolverOFocoAoTituloSeSePerdeu();
  }

  protected async retirar(motivo: IdentidadeDoMotivo): Promise<void> {
    await this.motivos.retirar(motivo);
    this.devolverOFocoAoTituloSeSePerdeu();
  }

  protected async tentarDeNovo(): Promise<void> {
    migrarFocoAposRenderizar(
      this.injector,
      `${this.idBase()}-tentar-de-novo`,
      `${this.idBase()}-titulo`,
    );
    await this.motivos.tentarDeNovo();
    this.devolverOFocoAoTituloSeSePerdeu();
  }

  private devolverOFocoAoTituloSeSePerdeu(): void {
    focarAposRenderizarSeSemFoco(this.injector, `${this.idBase()}-titulo`);
  }

  constructor() {
    this.motivos.carregar();
  }
}
