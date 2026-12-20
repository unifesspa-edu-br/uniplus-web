import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataDigitadaDirective, type DataDigitada } from './data-digitada.directive';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { instanteEmUtc } from '../wizard/documento/instante-em-utc';
import { coletarPaginas, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { TiposAtoApi, type TipoAtoPublicadoDto } from '@uniplus/shared-data/publicacoes';
import {
  acompanharLeitura,
  FalhaDeLeituraComponent,
  RecusaDoCampoComponent,
} from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { LeituraDeCatalogo } from '../wizard/passos/cronograma/catalogos/leitura-de-catalogo';
import { rotuloDoTipoDeAto } from '../wizard/passos/revisao/itens-do-ato';
import { AtoDaRetificacaoEmEdicao, LIMITE_DO_MOTIVO } from './ato-da-retificacao-em-edicao';

import { identificadorDoCampo, nomeDoCampoDaRetificacao } from './campos-da-retificacao';
import { faltasDoCampo } from './falta-do-campo';

type Campo =
  | 'motivo'
  | 'numero'
  | 'periodoInscricaoInicio'
  | 'periodoInscricaoFim'
  | 'tipoAtoCodigo'
  | 'orgao'
  | 'serie'
  | 'ano'
  | 'dataDoAto'
  | 'assinante';

@Component({
  selector: 'sel-motivo-e-ato-da-retificacao',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    RecusaDoCampoComponent,
    ReactiveFormsModule,
    DataDigitadaDirective,
  ],
  templateUrl: './motivo-e-ato-da-retificacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MotivoEAtoDaRetificacaoComponent {
  readonly recusas = input<readonly RecusaDoProblema[]>([]);
  readonly mostrarFaltas = input(false);
  readonly mostrarPeriodo = input(false);
  readonly periodoObrigatorio = input(false);
  protected readonly camposDoPeriodo = ['periodoInscricaoInicio', 'periodoInscricaoFim'] as const;
  protected readonly identificador = identificadorDoCampo;
  protected readonly nomeDoCampoDaRetificacao = nomeDoCampoDaRetificacao;
  protected readonly limiteDoMotivo = LIMITE_DO_MOTIVO;
  protected readonly idsDeDescricao = idsDeDescricao;
  protected readonly edicao = inject(AtoDaRetificacaoEmEdicao);
  private readonly retificacao = inject(RetificacaoEmEdicao, { optional: true });
  private readonly api = inject(TiposAtoApi);
  protected readonly tipos = signal<readonly TipoAtoPublicadoDto[]>([]);
  protected readonly campos = [
    {
      nome: 'orgao',
      rotulo: nomeDoCampoDaRetificacao('ato.orgao'),
      controle: this.edicao.formulario.controls.ato.controls.orgao,
    },
    {
      nome: 'serie',
      rotulo: nomeDoCampoDaRetificacao('ato.serie'),
      controle: this.edicao.formulario.controls.ato.controls.serie,
    },
    {
      nome: 'ano',
      rotulo: nomeDoCampoDaRetificacao('ato.ano'),
      controle: this.edicao.formulario.controls.ato.controls.ano,
    },
    {
      nome: 'dataDoAto',
      rotulo: nomeDoCampoDaRetificacao('ato.dataDoAto'),
      controle: this.edicao.formulario.controls.ato.controls.dataDoAto,
    },
    {
      nome: 'assinante',
      rotulo: nomeDoCampoDaRetificacao('ato.assinante'),
      controle: this.edicao.formulario.controls.ato.controls.assinante,
    },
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
    inject(DestroyRef).onDestroy(() => this.edicao.voltarADataDoAtoCompleta());
    for (const campo of this.camposDoPeriodo)
      this.edicao.formulario.controls[campo].valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe((valor) => this.registrarPeriodo(campo, valor));
    effect(() => {
      this.mostrarPeriodo();
      for (const campo of this.camposDoPeriodo)
        this.registrarPeriodo(campo, this.edicao.formulario.controls[campo].value);
    });
    this.catalogo.carregar();
  }

  private registrarPeriodo(
    campo: (typeof this.camposDoPeriodo)[number],
    valor: DataDigitada,
  ): void {
    const invalida = valor.incompleta || (!!valor.texto && !instanteEmUtc(valor.texto));
    const id = identificadorDoCampo(campo);
    if (this.mostrarPeriodo() && invalida)
      this.retificacao?.entradasInvalidas.marcar(id, 'Informe a data e a hora.');
    else this.retificacao?.entradasInvalidas.limpar(id);
  }

  protected nomeDoCampo(campo: Campo): string {
    return campo === 'motivo' || campo === 'numero' || campo.startsWith('periodoInscricao')
      ? campo
      : `ato.${campo}`;
  }

  protected recusasDoCampo(campo: string): readonly RecusaDoProblema[] {
    return this.recusas().filter(
      (recusa) => recusa.campo === campo || recusa.campo === `/${campo}`,
    );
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
    return faltasDoCampo(
      [
        ...this.edicao.faltas(),
        ...(this.periodoObrigatorio() ? this.edicao.faltasDoPeriodo() : []),
      ],
      this.nomeDoCampo(campo),
      this.mostrarFaltas(),
    ).map((falta) => falta.mensagem);
  }

  protected temErro(campo: Campo): boolean {
    return (
      this.faltasDoCampo(campo).length > 0 ||
      this.recusasDoCampo(this.nomeDoCampo(campo)).length > 0
    );
  }

  protected descricaoDoCampo(campo: Campo): string | null {
    const prefixo = `retificacao-${campo}`;
    return idsDeDescricao(
      campo === 'motivo' ? `${prefixo}-contador` : null,
      this.faltasDoCampo(campo).length ? `${prefixo}-erros` : null,
      this.recusasDoCampo(this.nomeDoCampo(campo)).length ? `${prefixo}-recusas` : null,
    );
  }

  protected rotuloDoTipo(tipo: TipoAtoPublicadoDto): string {
    return rotuloDoTipoDeAto([tipo], tipo.codigo);
  }
}
