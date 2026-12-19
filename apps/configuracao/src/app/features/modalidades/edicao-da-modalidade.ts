import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import {
  EnvioPendente,
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita';
import {
  aplicarRecusasDoProblema,
  marcarConflitoNoCampo,
  temCausasDeRecusa,
  validarParaEnvio,
} from '../../shared/formulario';
import {
  ModalidadeForm,
  ValoresDaModalidade,
  comandoDeAtualizacao,
  controleDoCampoDoServidor,
  criarFormularioDeModalidade,
  valoresDaModalidade,
} from './modalidade-form';
import { ModalidadeStore } from './modalidade.store';

const CAMPO_POR_CONFLITO: ReadonlyMap<string, keyof ModalidadeForm> = new Map([
  ['uniplus.configuracao.modalidade.nome_ja_existe', 'nome'],
]);

@Injectable()
export class EdicaoDaModalidade {
  private readonly api = inject(ModalidadesApi);
  private readonly store = inject(ModalidadeStore);
  private readonly router = inject(Router);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly envio = new EnvioPendente<ValoresDaModalidade>();
  readonly form = criarFormularioDeModalidade();
  readonly salvando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly conferencias = signal(0);

  constructor() {
    this.envio.abrir(this.store.id ?? '');
    effect(() => {
      const modalidade = this.store.modalidade();
      if (modalidade !== null && !untracked(this.envio.aguardandoReenvio)) {
        this.form.setValue(valoresDaModalidade(modalidade), { emitEvent: false });
      }
    });
  }

  salvar(): void {
    if (this.salvando() || this.store.id === null) return;
    this.erro.set(null);
    this.conferencias.update((valor) => valor + 1);
    if (!validarParaEnvio(this.form)) return;
    const valores = this.envio.valoresDoReenvio() ?? this.form.getRawValue();
    const contexto = this.envio.contexto(valores);
    this.salvando.set(true);
    this.api
      .atualizar(this.store.id, comandoDeAtualizacao(this.store.id, valores), contexto)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluir(resultado));
  }

  private concluir(resultado: ApiResult<void>): void {
    this.salvando.set(false);
    this.envio.concluir(resultado);
    travarEnquantoAguardaReenvio(this.form, this.envio);
    if (!resultado.ok) {
      this.aplicarFalha(resultado.problem);
      this.conferencias.update((valor) => valor + 1);
      return;
    }
    this.notifications.success('Modalidade atualizada', this.form.getRawValue().nome);
    void this.router.navigate(['/modalidades']);
  }

  private aplicarFalha(problema: ProblemDetails): void {
    if (problema.status === STATUS_HTTP.NAO_ENCONTRADO) {
      this.notifications.warning('Modalidade não encontrada', 'A lista será mostrada novamente.');
      void this.router.navigate(['/modalidades']);
      return;
    }
    if (temCausasDeRecusa(problema)) {
      this.aplicarRecusas(problema);
      return;
    }
    const titulo = this.problemI18n.resolve(problema).title;
    if (marcarConflitoNoCampo(problema, titulo, this.form, CAMPO_POR_CONFLITO)) return;
    this.erro.set(comAvisoDoEnvioPendente(titulo, this.envio));
    if (problema.status >= 500) this.notifications.errorFromProblem(problema);
  }

  private aplicarRecusas(problema: ProblemDetails): void {
    const controles = this.form.controls;
    const nomes = ['nome', 'descricao', 'baseLegal'] as const;
    const erros = nomes.map((nome) => controles[nome].errors);
    this.erro.set(aplicarRecusasDoProblema(problema, this.form, controleDoCampoDoServidor));
    if (problema.code === 'uniplus.configuracao.modalidade.estrutura_protegida_nao_editavel') {
      this.erro.set(this.problemI18n.resolve(problema).title);
    }
    nomes.forEach((nome, indice) => {
      const controle = controles[nome];
      if (controle.hasError('backend'))
        controle.setErrors({ ...erros[indice], ...controle.errors });
    });
  }
}
