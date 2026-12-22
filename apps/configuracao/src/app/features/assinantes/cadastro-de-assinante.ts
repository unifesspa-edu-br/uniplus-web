import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  textoDaRecusaOuTitulo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import {
  EnvioPendente,
  abrirNoFormulario,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  marcarConflitoNoCampo,
  validarParaEnvio,
} from '../../shared/formulario';
import {
  CampoDoAssinante,
  ValoresDoAssinante,
  controleDoCampoDoAssinante,
  criarFormularioDeAssinante,
  dadosDoCadastro,
  valoresEmBrancoDoAssinante,
} from './assinante-form';
import { AssinantesStore } from './assinantes.store';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';

const CAMPO_DO_CONFLITO: ReadonlyMap<string, CampoDoAssinante> = new Map([
  ['uniplus.configuracao.cadastro_de_assinantes.cpf_ja_cadastrado', 'cpf'],
]);
const SEM_ACESSO = 'Não foi possível cadastrar nesta unidade';

/** O formulário de cadastro de um assinante na unidade escolhida. */
@Injectable()
export class CadastroDeAssinante {
  private readonly api = inject(AssinantesApi);
  private readonly store = inject(AssinantesStore);
  private readonly escrita = inject(EscritaDosAssinantes);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  readonly form = criarFormularioDeAssinante();
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  private envio = new EnvioPendente<ValoresDoAssinante>();

  constructor() {
    // O que foi digitado numa unidade não pode ser enviado a outra nem ficar guardado.
    effect(() => {
      this.store.unidadeId();
      untracked(() => this.descartar());
    });
  }

  abrir(): void {
    if (this.escrita.gravando()) return;
    abrirNoFormulario(this.form, this.envio, this.alvo(), valoresEmBrancoDoAssinante());
    this.erro.set(comAvisoDoEnvioPendente(null, this.envio));
    this.aberto.set(true);
  }

  /** Os dados pessoais digitados não sobrevivem ao painel fechado. */
  fechar(): void {
    if (this.escrita.escrevendo()) return;
    this.aberto.set(false);
    this.form.reset(valoresEmBrancoDoAssinante());
  }

  salvar(): void {
    const unidadeId = this.store.unidadeId();
    if (unidadeId === null || this.escrita.gravando()) return;
    this.erro.set(null);
    if (!validarParaEnvio(this.form)) return;
    const valores = this.form.getRawValue();
    const envio = this.api.cadastrar(
      unidadeId,
      dadosDoCadastro(valores),
      this.envio.contexto(valores),
    );
    this.escrita.executar(envio, (result) => this.concluir(result));
  }

  private descartar(): void {
    this.aberto.set(false);
    this.erro.set(null);
    this.form.reset(valoresEmBrancoDoAssinante());
    this.envio = new EnvioPendente<ValoresDoAssinante>();
  }

  private alvo(): string {
    return `${this.store.unidadeId()}|novo`;
  }

  private concluir(result: ApiResult<AssinanteDto>): void {
    this.envio.concluir(result);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (result.ok) {
      this.notifications.success(
        this.escrita.aviso('Assinante cadastrado'),
        'O convite foi enviado por e-mail.',
      );
      this.encerrar('Assinante cadastrado. O convite foi enviado por e-mail.');
      return;
    }
    this.aplicarRecusa(result.problem);
  }

  private aplicarRecusa(problema: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problema).title;
    if (problema.status === STATUS_HTTP.NAO_ENCONTRADO) {
      this.notifications.warning(this.escrita.aviso(SEM_ACESSO), titulo);
      this.encerrar(`${SEM_ACESSO}. ${titulo}`);
      return;
    }
    const texto = textoDaRecusaOuTitulo(problema, titulo);
    if (!this.escrita.naUnidadeDeOrigem()) return this.avisarForaDaUnidade(texto);
    if (!marcarConflitoNoCampo(problema, texto, this.form, CAMPO_DO_CONFLITO)) {
      aplicarRecusasDoProblema(problema, this.form, controleDoCampoDoAssinante);
    }
    this.erro.set(comAvisoDoEnvioPendente(texto, this.envio));
    if (problema.status >= 500) this.notifications.errorFromProblem(problema);
  }

  /** Com outra unidade na tela o formulário já foi descartado: a recusa só chega pelo aviso. */
  private avisarForaDaUnidade(texto: string): void {
    this.notifications.warning(this.escrita.aviso(texto));
  }

  private encerrar(anuncio: string): void {
    this.aberto.set(false);
    this.form.reset(valoresEmBrancoDoAssinante());
    this.escrita.relerLista(anuncio);
  }
}
