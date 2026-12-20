import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  input,
} from '@angular/core';

import { razaoDaEdicaoParada } from '../../../shared/motivo-da-indisponibilidade/razao-da-edicao-parada';
import { primeiroMotivoAtivo } from '../../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { ExpansaoDoCronograma } from '../servicos/expansao-do-cronograma.service';
import {
  FormularioDoCronograma,
  type FaseNaLinhaDoTempo,
} from '../servicos/formulario-do-cronograma.service';
import { LeituraDaLinhaDoTempo } from '../servicos/leitura-da-linha-do-tempo.service';

@Component({
  selector: 'sel-cabecalho-da-fase',
  templateUrl: './cabecalho-da-fase.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabecalhoDaFaseComponent {
  private readonly injector = inject(Injector);
  readonly fase = input.required<FaseNaLinhaDoTempo>();
  protected readonly expansao = inject(ExpansaoDoCronograma);
  protected readonly leitura = inject(LeituraDaLinhaDoTempo);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;
  protected readonly linhaDoTempo = this.cronograma.linhaDoTempo;
  protected subir(): void {
    this.mover(-1);
  }

  protected descer(): void {
    this.mover(1);
  }

  protected motivoDoMovimento(direcao: -1 | 1): string | null {
    return primeiroMotivoAtivo(this.razoesDoMovimento(direcao));
  }

  protected bloqueadoNoMovimento(direcao: -1 | 1): boolean {
    return this.razoesDoMovimento(direcao).some((razao) => razao.ativa());
  }

  private razoesDoMovimento(direcao: -1 | 1) {
    const indice = this.fase().indice;
    return [
      razaoDaEdicaoParada(() => !this.cronograma.edicaoLiberada(), this.cronograma.idDoMotivo),
      { ativa: () => direcao === -1 && indice === 0, valor: `cr-fase-subir-motivo-${indice}` },
      {
        ativa: () => direcao === 1 && indice === this.linhaDoTempo().length - 1,
        valor: `cr-fase-descer-motivo-${indice}`,
      },
    ];
  }

  private mover(direcao: -1 | 1): void {
    if (!this.edicaoLiberada()) return;
    const { indice, grupo } = this.fase();
    this.cronograma.moverFase(indice, direcao);
    const destino = indice + direcao;
    if (destino !== 0 && destino !== this.linhaDoTempo().length - 1) return;
    afterNextRender(
      () => {
        const novaPosicao = this.linhaDoTempo().findIndex((item) => item.grupo === grupo);
        const acao = direcao === -1 ? 'subir' : 'descer';
        document.getElementById(`cr-fase-${acao}-${novaPosicao}`)?.focus();
      },
      { injector: this.injector },
    );
  }
}
