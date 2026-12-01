import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  type CondicaoEmClausula,
  EditorDeCondicoesComponent,
} from '@uniplus/shared-inscricao/formulario';
import { FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { TipoDoDadoCodigo } from '@uniplus/shared-data/configuracao';
import { EdicaoDoDado } from './edicao-do-dado';

/** As regras padrão do derivado: o valor que cada uma acrescenta e as condições em que vale. */
@Component({
  selector: 'cfg-dado-regras',
  imports: [EditorDeCondicoesComponent, FalhaDeLeituraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dado-regras.component.html',
  styleUrl: './dado-edicao.css',
})
export class DadoRegrasComponent {
  private readonly edicao = inject(EdicaoDoDado);

  protected readonly tiposDoDado = TipoDoDadoCodigo;
  protected readonly leitura = this.edicao.leitura;
  protected readonly dado = this.leitura.dado;
  protected readonly bloqueado = this.edicao.bloqueado;
  protected readonly regras = this.edicao.regras;

  protected opcoesDeContribuicao(
    contribui: string | null,
  ): readonly { valor: string; rotulo: string }[] {
    const ativos = this.leitura.valoresAtivos().map((valor) => ({ valor, rotulo: valor }));
    return contribui && !this.leitura.valoresAtivos().includes(contribui)
      ? [{ valor: contribui, rotulo: `${contribui} (desativado)` }, ...ativos]
      : ativos;
  }

  protected trocarContribuicao(indice: number, evento: Event): void {
    this.regras.trocarContribuicao(indice, (evento.target as HTMLSelectElement).value);
  }

  protected trocarCondicoes(indice: number, condicoes: readonly CondicaoEmClausula[]): void {
    this.regras.trocarCondicoes(indice, condicoes);
  }

  protected acrescentar(): void {
    this.edicao.acrescentarRegra();
  }

  protected salvar(): void {
    this.edicao.salvarRegras();
  }
}
