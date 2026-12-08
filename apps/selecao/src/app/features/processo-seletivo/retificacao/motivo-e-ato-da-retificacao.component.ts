import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { coletarPaginas, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { TiposAtoApi, type TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import { LeituraDeCatalogo } from '../wizard/passos/cronograma/catalogos/leitura-de-catalogo';
import { rotuloDoTipoDeAto } from '../wizard/passos/revisao/itens-do-ato';
import { AtoDaRetificacaoEmEdicao, LIMITE_DO_MOTIVO } from './ato-da-retificacao-em-edicao';

import { identificadorDoCampo, nomeDoCampoDaRetificacao } from './campos-da-retificacao';
import { faltasDoCampo } from './falta-do-campo';

type Campo =
  | 'motivo'
  | 'numero'
  | 'tipoAtoCodigo'
  | 'orgao'
  | 'serie'
  | 'ano'
  | 'dataDoAto'
  | 'assinante';

@Component({
  selector: 'sel-motivo-e-ato-da-retificacao',
  standalone: true,
  imports: [FalhaDeLeituraComponent, RecusaDoCampoComponent],
  templateUrl: './motivo-e-ato-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotivoEAtoDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly mostrarFaltas = input(false);
  protected readonly identificador = identificadorDoCampo;
  protected readonly nomeDoCampoDaRetificacao = nomeDoCampoDaRetificacao;
  protected readonly limiteDoMotivo = LIMITE_DO_MOTIVO;
  protected readonly edicao = inject(AtoDaRetificacaoEmEdicao);
  private readonly api = inject(TiposAtoApi);
  protected readonly tipos = signal<readonly TipoAtoPublicadoDto[]>([]);
  protected readonly campos = [
    { nome: 'orgao', rotulo: nomeDoCampoDaRetificacao('ato.orgao'), tipo: 'text' },
    { nome: 'serie', rotulo: nomeDoCampoDaRetificacao('ato.serie'), tipo: 'text' },
    { nome: 'ano', rotulo: nomeDoCampoDaRetificacao('ato.ano'), tipo: 'text' },
    { nome: 'dataDoAto', rotulo: nomeDoCampoDaRetificacao('ato.dataDoAto'), tipo: 'date' },
    { nome: 'assinante', rotulo: nomeDoCampoDaRetificacao('ato.assinante'), tipo: 'text' },
  ] as const;
  private readonly catalogo = new LeituraDeCatalogo({
    buscar: () => coletarPaginas((cursor) => this.api.listar({ cursor })),
    aplicar: (tipos) => this.tipos.set(tipos.filter((tipo) => tipo.congelaConfiguracao)),
  });
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById(identificadorDoCampo('ato.tipoAtoCodigo')),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.edicao.dataDoAtoIncompleta.set(false));
    this.catalogo.carregar();
  }

  protected nomeDoCampo(campo: Campo): string {
    return campo === 'motivo' || campo === 'numero' ? campo : `ato.${campo}`;
  }

  protected recusasDoCampo(campo: string): readonly RecusaDoProblema[] {
    return this.recusas().filter((recusa) => recusa.campo === campo);
  }

  protected recusasDoAto(): readonly RecusaDoProblema[] {
    const campos = [
      'ato.tipoAtoCodigo',
      ...this.campos.map((campo) => this.nomeDoCampo(campo.nome)),
    ];
    return this.recusas().filter(
      (recusa) =>
        recusa.campo === 'ato' ||
        (recusa.campo.startsWith('ato.') && !campos.includes(recusa.campo)),
    );
  }

  protected faltasDoCampo(campo: Campo): readonly string[] {
    return faltasDoCampo(this.edicao.faltas(), this.nomeDoCampo(campo), this.mostrarFaltas()).map(
      (falta) => falta.mensagem,
    );
  }

  protected temErro(campo: Campo): boolean {
    return (
      this.faltasDoCampo(campo).length > 0 ||
      this.recusasDoCampo(this.nomeDoCampo(campo)).length > 0
    );
  }

  protected descricaoDoCampo(campo: Campo): string | null {
    const prefixo = `retificacao-${campo}`;
    const descricoes = [
      ...(campo === 'motivo' ? [`${prefixo}-contador`] : []),
      ...(this.faltasDoCampo(campo).length ? [`${prefixo}-erros`] : []),
      ...(this.recusasDoCampo(this.nomeDoCampo(campo)).length ? [`${prefixo}-recusas`] : []),
    ];
    return descricoes.length ? descricoes.join(' ') : null;
  }

  protected rotuloDoTipo(tipo: TipoAtoPublicadoDto): string {
    return rotuloDoTipoDeAto([tipo], tipo.codigo);
  }

  protected atualizar(campo: Campo, evento: Event): void {
    const elemento = evento.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (campo === 'dataDoAto') {
      const incompleta = (elemento as HTMLInputElement).validity.badInput;
      this.edicao.dataDoAtoIncompleta.set(incompleta);
      if (incompleta) return;
    }
    this.edicao[campo].set(elemento.value);
  }
}
