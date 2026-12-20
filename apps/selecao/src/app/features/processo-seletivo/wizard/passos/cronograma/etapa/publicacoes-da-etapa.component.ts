import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { primeiroMotivoAtivo } from '../../../shared/motivo-da-indisponibilidade/primeiro-motivo-ativo';
import { TEXTO_DO_PAPEL_SEM_ATO } from '../../../shared/motivo-da-indisponibilidade/texto-do-papel-sem-ato';
import { CatalogoDeAtos } from '../catalogos/catalogo-de-atos.service';
import type { EtapaForm } from '../cronograma-form';
import { EdicaoDaEtapa } from '../servicos/edicao-da-etapa.service';
import { ExpansaoDoCronograma } from '../servicos/expansao-do-cronograma.service';
import { FormularioDoCronograma } from '../servicos/formulario-do-cronograma.service';

@Component({
  selector: 'sel-publicacoes-da-etapa',
  templateUrl: './publicacoes-da-etapa.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicacoesDaEtapaComponent {
  readonly grupo = input.required<FormGroup<EtapaForm>>();
  readonly indiceDaEtapa = input.required<number>();
  protected readonly catalogoDeAtos = inject(CatalogoDeAtos);
  protected readonly edicao = inject(EdicaoDaEtapa);
  protected readonly expansao = inject(ExpansaoDoCronograma);
  protected readonly cronograma = inject(FormularioDoCronograma);
  protected readonly textoDoPapelSemAto = TEXTO_DO_PAPEL_SEM_ATO;
  protected readonly edicaoLiberada = this.cronograma.edicaoLiberada;
  protected readonly idDoMotivo = this.cronograma.idDoMotivo;

  protected motivoDoPapel(produto: { atoCodigo: string }, indice: number): string | null {
    const posicao = this.indiceDaEtapa();
    return primeiroMotivoAtivo([
      { ativa: () => this.idDoMotivo() !== null, valor: this.idDoMotivo() },
      {
        ativa: () => produto.atoCodigo === '',
        valor: `cr-etapa-papel-sem-ato-${posicao}-${indice}`,
      },
      {
        ativa: () => produto.atoCodigo !== '' && !this.edicao.atoEhResultado(produto.atoCodigo),
        valor: `cr-etapa-papel-sem-resultado-${posicao}-${indice}`,
      },
    ]);
  }
}
