import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

import type { WizardDraft } from '../../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { RecusasDoCampoComponent } from '../../../shared/recusas/recusas-do-campo.component';
import type { RecusaOrdenada } from '../../../shared/recusas/ordem-das-recusas';
import { CatalogoDeFases } from '../../cronograma/catalogos/catalogo-de-fases.service';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { faltaDoAnoDoAto } from '../comando-de-publicacao';
import { itensDoAto, rotuloDoTipoDeAto } from '../itens-do-ato';
import { janelaDaInscricao, temFaseDeColetaInscricao } from '../periodo-de-inscricao';
import { ProntidaoDaPublicacao } from '../prontidao-da-publicacao.service';
import { ConferenciaDaPublicacao } from '../servicos/conferencia-da-publicacao.service';
import { estadoDoCampo, recusasNoCampo } from '../recusas-no-campo';
import { PublicacaoDoProcesso } from '../servicos/publicacao-do-processo.service';

/**
 * O documento e o ato da publicação: o formulário do ato e do período de inscrição, ou, quando o
 * processo já não aceita edição, o ato lido como texto. O rascunho é a fonte de verdade do
 * formulário: um `effect` o empurra para os controles sem realimentar o próprio evento, e o único
 * caminho de volta é `valueChanges`. O formulário habilita e desabilita os próprios controles, e
 * nunca `[disabled]` no template, que perde a corrida contra o `FormGroup`.
 */
@Component({
  selector: 'sel-ato-da-publicacao',
  imports: [
    ReactiveFormsModule,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ValorEmConsultaComponent,
    RecusasDoCampoComponent,
  ],
  templateUrl: './ato-da-publicacao.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'step-section',
    role: 'region',
    'aria-labelledby': 'revisao-documento-titulo',
  },
})
export class AtoDaPublicacaoComponent {
  readonly comAtalhoParaOPasso = input(true);
  protected readonly store = inject(ProcessoSeletivoStore);
  private readonly motivoAtual = inject(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
  protected readonly idDoMotivo = computed(() =>
    this.store.aceitaEdicao() ? null : this.motivoAtual(),
  );
  protected readonly prontidao = inject(ProntidaoDaPublicacao);
  protected readonly conferencia = inject(ConferenciaDaPublicacao);
  protected readonly publicacao = inject(PublicacaoDoProcesso);
  private readonly catalogoDeFases = inject(CatalogoDeFases);
  private readonly recusasDaPublicacao = inject(RecusasDaPublicacao);
  private readonly dataBr = new DateBrPipe();

  protected readonly form = new FormGroup({
    numero: new FormControl<string>('', { nonNullable: true }),
    tipoAtoCodigo: new FormControl<string>('', { nonNullable: true }),
    orgao: new FormControl<string>('', { nonNullable: true }),
    serie: new FormControl<string>('', { nonNullable: true }),
    ano: new FormControl<string>('', { nonNullable: true }),
    dataDoAto: new FormControl<string>('', { nonNullable: true }),
    assinante: new FormControl<string>('', { nonNullable: true }),
    periodoInscricaoInicio: new FormControl<string>('', { nonNullable: true }),
    periodoInscricaoFim: new FormControl<string>('', { nonNullable: true }),
  });

  private readonly valoresDoRascunho = computed(() => {
    const { numero, ato, periodoInscricaoInicio, periodoInscricaoFim } =
      this.store.draft().publicacao;
    return { numero, ...ato, periodoInscricaoInicio, periodoInscricaoFim };
  });

  private readonly recusasDaTela = computed(() => this.recusasDaPublicacao.recusas());
  private readonly rascunhoAlterado = computed(() => this.recusasDaPublicacao.rascunhoAlterado());

  private recusasDe(campo: string): readonly RecusaOrdenada[] {
    return recusasNoCampo(this.recusasDaTela(), campo, this.rascunhoAlterado());
  }

  /** O ano em branco, dito no campo; só uma recusa que ainda vale do servidor fala no lugar dele. */
  protected readonly ano = computed(() =>
    estadoDoCampo(
      'rev-ano',
      this.recusasDe('ato.ano'),
      faltaDoAnoDoAto(this.store.draft().publicacao.ato.ano),
    ),
  );
  protected readonly tipoDeAto = computed(() =>
    estadoDoCampo('rev-tipo-ato', this.recusasDe('ato.tipoAtoCodigo'), null),
  );
  protected readonly inicioDoPeriodo = computed(() =>
    estadoDoCampo('rev-periodo-inicio', this.recusasDe('periodoInscricaoInicio'), null),
  );
  protected readonly fimDoPeriodo = computed(() =>
    estadoDoCampo('rev-periodo-fim', this.recusasDe('periodoInscricaoFim'), null),
  );

  protected readonly temFaseDeColeta = computed(() =>
    temFaseDeColetaInscricao(this.store.draft(), this.catalogoDeFases.fasePorId()),
  );

  protected readonly janelaDaInscricao = computed(() =>
    janelaDaInscricao(this.store.draft(), this.catalogoDeFases.fasePorId()),
  );

  /** O período de inscrição transcrito, quando o cronograma não tem fase que o derive. */
  protected readonly periodoDeInscricaoLido = computed(() => {
    const { periodoInscricaoInicio, periodoInscricaoFim } = this.store.draft().publicacao;
    return periodoInscricaoInicio && periodoInscricaoFim
      ? `${periodoInscricaoInicio} até ${periodoInscricaoFim}`
      : '';
  });

  /**
   * A transcrição do ato gravada no rascunho, para o processo que não aceita edição e ainda não
   * tem ato publicado a mostrar (cancelado, encerrado).
   */
  protected readonly atoDoRascunhoLido = computed(() => {
    const { numero, ato } = this.store.draft().publicacao;
    return itensDoAto({
      ...ato,
      numero: numero.trim() || 'Não informado',
      tipo: rotuloDoTipoDeAto(this.prontidao.tiposAto(), ato.tipoAtoCodigo),
      dataDoAto: ato.dataDoAto ? this.dataBr.transform(ato.dataDoAto) : '',
    });
  });

  /** O ato vigente do processo já publicado, na ordem do formulário que ele substitui. */
  protected readonly resumoDoAto = computed(() => {
    const leitura = this.publicacao.atoPublicado();
    if (leitura?.estado !== 'lido') return [];

    const { ato } = leitura;
    const tipo = this.prontidao.tiposAto().find((item) => item.codigo === ato.tipoCodigo);
    return itensDoAto({
      ...ato,
      numero: ato.numero?.trim() || 'não informado',
      tipo: tipo?.nome ?? ato.tipoCodigo,
      ano: String(ato.ano),
      dataDoAto: this.dataBr.transform(ato.dataDoAto),
    });
  });

  constructor() {
    this.empurrarRascunhoParaOFormulario();
    this.habilitarFormularioConformeAEdicao();
    this.limparTipoDeAtoForaDoCatalogo();
    this.gravarFormularioNoRascunho();
  }

  /**
   * Um "Atualizar checklist" pode trazer um catálogo sem o tipo escolhido antes, que deixou de ser
   * vigente entre as duas leituras. O `<select>` recua para o placeholder, e sem a limpeza o
   * rascunho guardaria o código velho, aprovado por `validar()` e recusado só depois da
   * confirmação. Só limpa com o catálogo definitivamente carregado, nunca durante a primeira carga.
   */
  private limparTipoDeAtoForaDoCatalogo(): void {
    effect(() => {
      const carregando = this.prontidao.carregando();
      const erro = this.prontidao.erro();
      const tipos = this.prontidao.tiposAto();
      if (carregando || erro !== null) return;

      untracked(() => {
        const { ato } = this.store.draft().publicacao;
        if (ato.tipoAtoCodigo !== '' && !tipos.some((tipo) => tipo.codigo === ato.tipoAtoCodigo)) {
          this.store.patchObjectSection('publicacao', { ato: { ...ato, tipoAtoCodigo: '' } });
        }
      });
    });
  }

  private empurrarRascunhoParaOFormulario(): void {
    effect(() => {
      const valores = this.valoresDoRascunho();
      untracked(() => {
        for (const chave of Object.keys(valores) as (keyof typeof valores)[]) {
          const controle = this.form.controls[chave];
          if (controle.value !== valores[chave])
            controle.setValue(valores[chave], { emitEvent: false });
        }
      });
    });
  }

  private habilitarFormularioConformeAEdicao(): void {
    effect(() => {
      const habilitado = this.store.aceitaEdicao();
      untracked(() => {
        if (habilitado && this.form.disabled) this.form.enable({ emitEvent: false });
        if (!habilitado && this.form.enabled) this.form.disable({ emitEvent: false });
      });
    });
  }

  private gravarFormularioNoRascunho(): void {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe((valores) => {
      this.store.patchObjectSection('publicacao', this.secaoDoFormulario(valores));
    });
  }

  /** A seção `publicacao` do rascunho que os valores do formulário descrevem; o ausente vira vazio. */
  private secaoDoFormulario(
    valores: typeof this.form.value,
  ): Omit<WizardDraft['publicacao'], 'anexos'> {
    return {
      numero: valores.numero ?? '',
      periodoInscricaoInicio: valores.periodoInscricaoInicio ?? '',
      periodoInscricaoFim: valores.periodoInscricaoFim ?? '',
      ato: this.atoDoFormulario(valores),
    };
  }

  private atoDoFormulario(valores: typeof this.form.value): WizardDraft['publicacao']['ato'] {
    return {
      orgao: valores.orgao ?? '',
      serie: valores.serie ?? '',
      ano: valores.ano ?? '',
      dataDoAto: valores.dataDoAto ?? '',
      assinante: valores.assinante ?? '',
      tipoAtoCodigo: valores.tipoAtoCodigo ?? '',
    };
  }
}
