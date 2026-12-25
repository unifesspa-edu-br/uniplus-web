import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  SELECAO_BASE_PATH,
  type LocalDaPortaria,
  type PedidoDePortaria,
  type PortariaSemContagemDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { diaNoFuso } from '@uniplus/shared-utils';

import { LeiturasEmOrdem } from '../../../processo-seletivo/leitura';
import { TEXTO_DA_REVISAO_ANTIGA } from '../cadastro/textos-do-cadastro';

import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DA_RESPOSTA_INCERTA, TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import { lerAnalisesDoProcesso, type AnaliseParaPortaria } from './analises-do-processo';
import {
  envioDaCorrecao,
  envioDeOutraPortaria,
  lerPortariaParaCorrigir,
  type EnvioDaPortaria,
} from './envio-da-portaria';
import {
  ANALISES_QUE_NAO_MUDAM,
  DATA_FALTANDO,
  FALTAM_AS_ANALISES,
  FALTA_A_DATA,
  FALTA_O_NUMERO,
  NUMERO_E_DATA_FIXOS,
  NUMERO_FIXO_E_DATA_FALTANDO,
  RECUSAS_DA_PORTARIA,
  SEM_ANALISE_PARA_PORTARIA,
} from './textos-da-portaria';

const CAMPO_DA_RECUSA = {
  numero_invalido: 'numero',
  numero_repetido: 'numero',
  data_invalida: 'data',
  analise_invalida: 'analises',
  analise_em_uso: 'analises',
};

let semente = 0;

/** Cadastra ou corrige a portaria: número, data e as análises que ela cobre. */
@Component({
  selector: 'sel-portaria-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portaria-dialog.component.html',
  styleUrl: './portarias.css',
})
export class PortariaDialogComponent {
  readonly processoId = input.required<string>();
  readonly faseIds = input.required<readonly string[]>();
  /** A portaria a corrigir; `null` cadastra outra. */
  readonly portaria = input<PortariaSemContagemDto | null>(null);
  readonly aberto = model(false);
  readonly atualizar = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    data: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly marcadas = signal<ReadonlySet<string>>(new Set());
  /** `lendo` enquanto consulta as fases; `falhou` quando alguma não pôde ser lida. */
  protected readonly analises = signal<readonly AnaliseParaPortaria[] | 'lendo' | 'falhou'>(
    'lendo',
  );
  protected readonly conferido = signal(false);
  /** A portaria que preencheu a janela na correção; `null` no cadastro e até ser lida. */
  protected readonly atual = signal<PortariaSemContagemDto | null>(null);
  protected readonly leitura = signal<'lendo' | 'falhou' | 'lida'>('lida');
  private revisao = '';
  private readonly ordem = new LeiturasEmOrdem();
  private readonly ordemDasAnalises = new LeiturasEmOrdem();
  private readonly portariaId = computed(() => this.portaria()?.id ?? null);
  protected readonly idDoCorpo = `sel-portaria-${++semente}`;
  protected readonly hoje = diaNoFuso(new Date());
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly textoSemAnalise = SEM_ANALISE_PARA_PORTARIA;
  protected readonly textoDasQueNaoMudam = ANALISES_QUE_NAO_MUDAM;

  private readonly envioDaJanela = computed(() => this.escolherEnvio());
  protected readonly pedido = computed(() => this.envioDaJanela().pedido);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, RECUSAS_DA_PORTARIA),
  );
  protected readonly complemento = computed(() => {
    const desatualizada = this.recusa().gerais.some(({ codigo }) =>
      codigo.endsWith('.desatualizada'),
    );
    return desatualizada ? TEXTO_DA_REVISAO_ANTIGA : this.pedido().aviso();
  });
  protected readonly titulo = computed(() =>
    this.portaria() === null
      ? 'Cadastrar portaria'
      : `Corrigir a portaria ${this.portaria()?.numero}`,
  );
  protected readonly acao = computed(() => {
    if (this.pedido().retido()) return 'Repetir envio';
    return this.portaria() === null ? 'Cadastrar' : 'Salvar';
  });
  protected readonly numeroFixo = computed(() => this.atual()?.numeroEDataPodemMudar === false);
  /** A data que falta numa portaria antiga se preenche mesmo depois da banca confirmada. */
  protected readonly dataFixa = computed(() => this.numeroFixo() && this.atual()?.data !== null);
  protected readonly avisoDosCampos = computed(() => this.escolherAviso());
  /** As análises da portaria que não são opção de quem corrige: vão no pedido como estão. */
  protected readonly fixas = computed(() => {
    const lidas = this.analises();
    if (typeof lidas === 'string') return [];
    const daPortaria = this.atual()?.analises ?? [];
    return daPortaria.filter(({ analiseId }) => !lidas.some((o) => o.analiseId === analiseId));
  });

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      this.processoId();
      this.portariaId();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erroDoNumero(): string {
    const invalido = this.conferido() && this.formulario.controls.numero.invalid;
    return erroDoCampo(this.recusa(), 'numero', invalido ? FALTA_O_NUMERO : '');
  }

  protected erroDaData(): string {
    const { value, invalid } = this.formulario.controls.data;
    const invalido = this.conferido() && (invalid || value > this.hoje);
    return erroDoCampo(this.recusa(), 'data', invalido ? FALTA_A_DATA : '');
  }

  protected erroDasAnalises(): string {
    const faltam = this.conferido() && this.marcadas().size === 0;
    return erroDoCampo(this.recusa(), 'analises', faltam ? FALTAM_AS_ANALISES : '');
  }

  protected descritoPor(campo: string, comErro: boolean, comAviso: boolean): string | null {
    const ids = [
      comErro ? `${this.idDoCorpo}-${campo}` : '',
      comAviso ? `${this.idDoCorpo}-aviso` : '',
    ];
    return ids.filter(Boolean).join(' ') || null;
  }

  protected marcar(analiseId: string): void {
    this.marcadas.update((marcadas) => {
      const depois = new Set(marcadas);
      if (!depois.delete(analiseId)) depois.add(analiseId);
      return depois;
    });
  }

  protected async lerAnalises(): Promise<void> {
    const aindaVale = this.ordemDasAnalises.iniciar();
    this.analises.set('lendo');
    const lidas = await lerAnalisesDoProcesso({
      http: this.http,
      basePath: this.basePath,
      processoId: this.processoId(),
      faseIds: this.faseIds(),
    });
    if (aindaVale() && !this.destroyRef.destroyed) this.analises.set(lidas ?? 'falhou');
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando() || this.leitura() !== 'lida') return;
    this.conferido.set(true);
    if (!this.pedido().retido() && !this.preenchida()) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private preenchida(): boolean {
    const { data } = this.formulario.getRawValue();
    return this.formulario.valid && data <= this.hoje && this.marcadas().size > 0;
  }

  private digitada(): PedidoDePortaria {
    const { numero, data } = this.formulario.getRawValue();
    return { numero: numero.trim(), data, analises: [...this.marcadas()] };
  }

  protected async lerPortaria(): Promise<void> {
    const local = this.localDaPortaria();
    if (local === null) return;
    const aindaVale = this.ordem.iniciar();
    this.leitura.set('lendo');
    const lida = await lerPortariaParaCorrigir(this.api, local);
    if (!aindaVale() || this.destroyRef.destroyed) return;
    if (lida !== null) this.partirDe(lida.portaria, lida.revisao);
    this.leitura.set(lida === null ? 'falhou' : 'lida');
  }

  private partirDe(portaria: PortariaSemContagemDto, revisao: string): void {
    this.revisao = revisao;
    this.atual.set(portaria);
    this.preencher({
      numero: portaria.numero,
      data: portaria.data ?? '',
      analises: portaria.analises.map(({ analiseId }) => analiseId),
    });
  }

  private localDaPortaria(): LocalDaPortaria | null {
    const portariaId = this.portariaId();
    return portariaId === null ? null : { processoId: this.processoId(), portariaId };
  }

  private escolherEnvio(): EnvioDaPortaria {
    const local = this.localDaPortaria();
    if (local === null) {
      const doProcesso = this.envios.doProcesso(this.processoId());
      return envioDeOutraPortaria(this.api, this.processoId(), doProcesso);
    }
    return envioDaCorrecao(this.api, local, () => this.revisao, this.envios.daPortaria(local));
  }

  private escolherAviso(): string {
    const portaria = this.atual();
    if (this.dataFixa()) return NUMERO_E_DATA_FIXOS;
    if (this.numeroFixo()) return NUMERO_FIXO_E_DATA_FALTANDO;
    return portaria !== null && portaria.data === null ? DATA_FALTANDO : '';
  }

  private async enviar(): Promise<void> {
    const envio = this.envioDaJanela();
    const aceito = await envio.enviar(() => this.digitada());
    if (this.destroyRef.destroyed || this.pedido() !== envio.pedido) return;
    if (aceito) this.concluir();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    const cadastro = this.portaria() === null;
    this.notificacoes.success(cadastro ? 'Portaria cadastrada' : 'Portaria corrigida');
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    this.ordem.descartar();
    this.atual.set(null);
    this.leitura.set('lida');
    this.pedido().reabrir(
      () => this.retomar(),
      () => this.comecar(),
    );
    void this.lerAnalises();
  }

  /** Com envio sem resposta, a janela mostra o que foi mandado, sem ler a portaria de novo. */
  private retomar(): void {
    const pendente = this.envioDaJanela().pendente();
    this.revisao = pendente?.revisao ?? '';
    this.atual.set(this.portaria());
    this.preencher(pendente?.dados ?? null);
  }

  private comecar(): void {
    this.preencher(null);
    void this.lerPortaria();
  }

  private preencher(dados: PedidoDePortaria | null): void {
    this.formulario.reset({ numero: dados?.numero ?? '', data: dados?.data ?? '' });
    this.marcadas.set(new Set(dados?.analises));
    this.conferido.set(false);
  }
}
