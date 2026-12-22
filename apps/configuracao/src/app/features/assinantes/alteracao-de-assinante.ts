import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  textoDaRecusaOuTitulo,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { AssinanteDto, AssinantesApi } from '@uniplus/shared-data/configuracao';
import { aplicarRecusasDoProblema, validarParaEnvio } from '../../shared/formulario';
import {
  ValoresDaAlteracao,
  alteracaoDosDados,
  aplicarValoresLidos,
  controleDoCampoDoAssinante,
  criarFormularioDeAssinante,
  valoresEmBrancoDoAssinante,
} from './assinante-form';
import { AssinantesStore } from './assinantes.store';
import { desfechoIncerto } from './desfecho-da-escrita';
import { EscritaDosAssinantes } from './escrita-dos-assinantes';
import { LeituraDoAssinante } from './leitura-do-assinante';
import { aguardaAceite } from './rotulos-do-assinante';

const RELER = 'O que você digitou foi mantido. Confira os dados antes de salvar.';
const NAO_CONFIRMADA = 'Não foi possível confirmar se a alteração foi feita.';
const SEM_ALTERACAO = 'Não foi possível alterar o assinante';

/** A alteração do nome e dos contatos de um assinante; o CPF não muda. */
@Injectable()
export class AlteracaoDeAssinante {
  private readonly api = inject(AssinantesApi);
  private readonly store = inject(AssinantesStore);
  private readonly leitura = inject(LeituraDoAssinante);
  private readonly escrita = inject(EscritaDosAssinantes);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);

  readonly form = criarFormularioDeAssinante();
  readonly aberto = signal(false);
  readonly erro = signal<string | null>(null);
  readonly cpfMascarado = signal('');
  /** O que foi lido por último: a referência para saber o que a pessoa mudou. */
  private readonly lidos = signal<ValoresDaAlteracao | null>(null);
  private readonly emailDigitado = signal('');

  /** Só o painel aberto acompanha a leitura: os contatos abertos à parte têm o próprio aviso. */
  readonly falhaDaLeitura = computed(() => (this.aberto() ? this.leitura.falha() : null));
  readonly lendo = computed(() => this.aberto() && this.leitura.carregando());
  readonly pronta = computed(() => this.lidos() !== null && this.leitura.completa());
  /** A troca do e-mail de quem ainda não aceitou gera outro convite. */
  readonly avisoDoConvite = computed(() => {
    const cadastro = this.leitura.cadastro();
    const antes = this.lidos()?.email;
    if (!cadastro || antes === undefined || !aguardaAceite(cadastro)) return null;
    return this.emailDigitado().trim() === antes
      ? null
      : 'Ao salvar o novo e-mail, um novo convite é enviado para ele.';
  });

  constructor() {
    this.form.controls.cpf.disable();
    this.form.controls.email.valueChanges.subscribe((email) => this.emailDigitado.set(email));
    effect(() => {
      this.store.unidadeId();
      untracked(() => this.descartar());
    });
    effect(() => {
      if (this.leitura.completa()) untracked(() => this.receberLidos());
    });
  }

  abrir(assinante: AssinanteDto): void {
    if (this.escrita.gravando()) return;
    this.limpar();
    this.cpfMascarado.set(assinante.cpfMascarado);
    this.aberto.set(true);
    this.leitura.abrir(assinante);
  }

  /** O painel pode já ter se fechado sozinho, pelo X ou por Esc: o descarte vale do mesmo jeito. */
  fechar(): void {
    if (!this.escrita.escrevendo()) this.descartar();
  }

  lerDeNovo(): void {
    this.leitura.reler();
  }

  salvar(): void {
    const unidadeId = this.store.unidadeId();
    const cadastro = this.leitura.cadastro();
    const lidos = this.lidos();
    if (!this.pronta() || this.escrita.gravando() || !unidadeId || !cadastro || !lidos) return;
    this.erro.set(null);
    if (!validarParaEnvio(this.form)) return;
    const dados = alteracaoDosDados(this.form.getRawValue(), lidos);
    if (dados === null) return this.fecharSemEnviar();
    const envio = this.api.alterar(unidadeId, cadastro.id, cadastro.versaoDoCadastro, dados);
    this.escrita.executar(envio, (result) => this.concluir(result));
  }

  /** Os contatos lidos e digitados não sobrevivem ao painel fechado nem à troca de unidade. */
  private descartar(): void {
    this.aberto.set(false);
    this.leitura.fechar();
    this.limpar();
  }

  private fecharSemEnviar(): void {
    this.fechar();
    this.escrita.anuncio.set('Nenhum dado foi alterado.');
  }

  private receberLidos(): void {
    const cadastro = this.leitura.cadastro();
    const contatos = this.leitura.contatos();
    if (!this.aberto() || !cadastro || !contatos) return;
    this.lidos.set(
      aplicarValoresLidos(this.form, { ...contatos, nome: cadastro.nome }, this.lidos()),
    );
  }

  private limpar(): void {
    this.erro.set(null);
    this.lidos.set(null);
    this.cpfMascarado.set('');
    this.form.reset(valoresEmBrancoDoAssinante());
  }

  private concluir(result: ApiResult<AssinanteDto>): void {
    if (result.ok) {
      this.notifications.success(this.escrita.aviso('Assinante alterado'));
      this.encerrar('Assinante alterado.');
      return;
    }
    this.aplicarRecusa(result.problem);
  }

  private aplicarRecusa(problema: ProblemDetails): void {
    const titulo = this.problemI18n.resolve(problema).title;
    if (problema.status === STATUS_HTTP.NAO_ENCONTRADO) return this.encerrarSemAcesso(titulo);
    const incerto = desfechoIncerto(problema);
    const texto = incerto ? NAO_CONFIRMADA : textoDaRecusaOuTitulo(problema, titulo);
    if (!this.aberto()) return this.avisarSemPainel(texto);
    if (incerto || [409, 412].includes(problema.status)) return this.relerAntesDeRepetir(texto);
    aplicarRecusasDoProblema(problema, this.form, controleDoCampoDoAssinante);
    this.erro.set(texto);
  }

  private encerrarSemAcesso(titulo: string): void {
    this.notifications.warning(this.escrita.aviso(SEM_ALTERACAO), titulo);
    this.encerrar(`${SEM_ALTERACAO}. ${titulo}`);
  }

  /** Com o painel já fechado, pela troca de unidade ou à mão, a recusa só chega pelo aviso. */
  private avisarSemPainel(texto: string): void {
    this.notifications.warning(this.escrita.aviso(texto));
    this.escrita.relerLista(texto);
  }

  /** O cadastro mudou, ou a escrita pode ter sido feita: o envio seguinte vai sobre o que há. */
  private relerAntesDeRepetir(texto: string): void {
    this.erro.set(`${texto} ${RELER}`);
    this.leitura.reler();
    this.escrita.relerLista('');
  }

  private encerrar(anuncio: string): void {
    this.descartar();
    this.escrita.relerLista(anuncio);
  }
}
