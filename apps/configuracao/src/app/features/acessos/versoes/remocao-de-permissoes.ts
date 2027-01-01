import { Injectable, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import {
  type CausaDeCampo,
  type ProblemDetails,
  ProblemI18nService,
  distribuirCausas,
  textoDasCausas,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { CategoriaDaRemocao } from '@uniplus/shared-data/autorizacao';
import { descartarRecusasDoServidor, marcarCausasNoControle } from '../../../shared/formulario';
import { mensagemDasDemaisCausas } from '../falha-de-servidor';
import { LIMITE_DO_MOTIVO } from '../motivo-dialog.component';
import { EnvioDaVersao } from './envio-da-versao';
import { EscritaDoPerfil } from './escrita-do-perfil';

const SEM_PERMISSAO = 'Marque ao menos uma permissão a remover.';

/** A remoção avulsa: retira permissões da versão em vigor, na hora e com motivo. */
@Injectable()
export class RemocaoDePermissoes {
  private readonly envio = inject(EnvioDaVersao);
  private readonly escrita = inject(EscritaDoPerfil);
  private readonly problemas = inject(ProblemI18nService);
  private readonly notificacoes = inject(NotificationService);
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly erroDasPermissoes = signal<string | null>(null);
  readonly selecionadas = signal<ReadonlySet<string>>(new Set());
  readonly tentou = signal(false);
  /** Cresce a cada conferência sem sucesso (local ou da API): a tela leva o foco ao que precisa de correção. */
  readonly conferencias = signal(0);
  readonly form = new FormGroup({
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LIMITE_DO_MOTIVO)],
    }),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly quantidade = computed(() => this.selecionadas().size);
  /** Cresce a cada troca de perfil: a resposta pedida no anterior deixa de valer. */
  private geracao = 0;

  /** O que foi aberto ou enviado para um perfil não passa para outro. */
  abandonar(): void {
    this.geracao++;
    this.envio.abandonar();
    this.aberto.set(false);
    this.erro.set(null);
    this.erroDasPermissoes.set(null);
    this.conferencias.set(0);
  }

  abrir(): void {
    if (this.escrita.gravando()) return;
    this.form.reset({ motivo: '', categoria: '' });
    this.selecionadas.set(new Set());
    this.erro.set(null);
    this.erroDasPermissoes.set(null);
    this.tentou.set(false);
    this.aberto.set(true);
  }

  alternar(codigo: string): void {
    const proximas = new Set(this.selecionadas());
    if (!proximas.delete(codigo)) proximas.add(codigo);
    this.selecionadas.set(proximas);
    this.erroDasPermissoes.set(null);
  }

  confirmar(perfilId: string): Promise<void> {
    if (!this.conferir()) return Promise.resolve();
    return this.escrita.executar(
      'remocao',
      () => this.remover(perfilId),
      (mensagem) => {
        this.erro.set(mensagem);
        this.conferencias.update((n) => n + 1);
      },
    );
  }

  /** Confere o formulário e as permissões marcadas antes do envio; a falha pede o foco. */
  private conferir(): boolean {
    this.tentou.set(true);
    this.erro.set(null);
    descartarRecusasDoServidor(this.form);
    if (this.selecionadas().size === 0) this.erroDasPermissoes.set(SEM_PERMISSAO);
    if (this.form.invalid) this.form.markAllAsTouched();
    const valido = !this.form.invalid && this.selecionadas().size > 0;
    if (!valido) this.conferencias.update((n) => n + 1);
    return valido;
  }

  private async remover(perfilId: string): Promise<void> {
    const geracao = this.geracao;
    const desfecho = await this.envio.executar(
      { tipo: 'remocao', perfilId, corpo: this.corpo() },
      () => undefined,
    );
    if (geracao !== this.geracao) return;
    if (desfecho.tipo === 'recusado') {
      this.recusar(desfecho.problema);
      this.conferencias.update((n) => n + 1);
      return;
    }
    this.concluir();
  }

  private concluir(): void {
    this.aberto.set(false);
    this.notificacoes.success('Permissões removidas');
    this.escrita.recarregar();
  }

  private corpo() {
    const { motivo, categoria } = this.form.getRawValue();
    return {
      permissoes: [...this.selecionadas()].sort(),
      motivo: motivo.trim(),
      categoria: categoria as CategoriaDaRemocao,
    };
  }

  /** Todas as causas de cada campo vão a ele, e as demais ao alerta do diálogo. */
  private recusar(problema: ProblemDetails): void {
    const { porCampo, gerais } = distribuirCausas(problema.errors, campoDaRemocao);
    porCampo.forEach((causas, campo) => this.aplicar(campo, causas, problema));
    this.erro.set(mensagemDasDemaisCausas(this.problemas, this.notificacoes, problema, gerais));
  }

  /** A lista de permissões não é controle do formulário: mostra as recusas dela num só texto. */
  private aplicar(
    campo: CampoDaRemocao,
    causas: readonly CausaDeCampo[],
    problema: ProblemDetails,
  ): void {
    if (campo === 'permissoes') this.erroDasPermissoes.set(textoDasCausas(causas));
    else marcarCausasNoControle(this.form.controls[campo], causas, problema);
  }
}

type CampoDaRemocao = 'permissoes' | 'motivo' | 'categoria';

/** O campo da remoção que a causa aponta, sem diferenciar maiúsculas de minúsculas. */
function campoDaRemocao(campo: string): CampoDaRemocao | null {
  const nome = campo.toLowerCase();
  return nome === 'permissoes' || nome === 'motivo' || nome === 'categoria' ? nome : null;
}
