import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injectable,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import {
  ApiResult,
  ProblemDetails,
  ProblemI18nService,
  separarCausas,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ModeloFormularioView, ModelosFormularioApi } from '@uniplus/shared-data/configuracao';
import {
  distribuirRecusas,
  FATO_DOCUMENTO_IDENTIFICACAO,
  distribuirRecusasDosDocumentos,
  ehRecusaDeDocumento,
  conteudoParaEnvio,
  semDadosBasicosInalterados,
  type ConteudoDoFormulario,
  type DocumentoExigidoDoFormulario,
  type RecusasDoDocumento,
  type RecusasDoConteudo,
} from '@uniplus/shared-inscricao/formulario';
import { conteudoDoModelo, montarConteudoParaOModelo } from './conteudo-do-modelo';
import type { PendenciaDoConteudo } from './pendencias-do-conteudo';
import { focoEstaLivre } from '../../shared/foco';
import {
  aplicarRecusasDoProblema,
  temCausasDeRecusa,
  validarParaEnvio,
} from '../../shared/formulario';
import { AVISO_DO_ENVIO_PENDENTE, EnvioPendente } from '../../shared/escrita';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import { ModeloFormularioEdicaoStore } from './modelo-formulario-edicao.store';

const SEM_RECUSAS: RecusasDoConteudo = {
  porItem: new Map(),
  porRestricao: new Map(),
  porPagina: new Map(),
  porTermo: new Map(),
  porGrupo: new Map(),
  gerais: [],
};

type ComandoDoModelo = Parameters<ModelosFormularioApi['atualizar']>[1];

interface CabecalhoForm {
  nome: FormControl<string>;
  descricao: FormControl<string>;
  tipoProcessoCodigo: FormControl<string>;
}

@Injectable()
export class EdicaoDoConteudoDoModelo {
  private readonly api = inject(ModelosFormularioApi);
  private readonly store = inject(ModeloFormularioEdicaoStore);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly documento = inject(DOCUMENT);
  private readonly id = this.store.id;
  readonly modelo = this.store.modelo;
  readonly conteudo = signal<ConteudoDoFormulario | null>(null);
  readonly salvando = signal(false);
  private readonly aguardandoRecarga = signal(false);
  /** Inclui a espera pela recarga: o formulário só volta a aceitar edição quando reflete o que foi gravado. */
  readonly somenteLeitura = computed(() => this.salvando() || this.aguardandoRecarga());
  private readonly envio = new EnvioPendente<ComandoDoModelo>();
  /** Além da gravação, o envio sem desfecho: até o reenvio, os dados não podem mudar. */
  readonly edicaoTravada = computed(() => this.somenteLeitura() || this.envio.aguardandoReenvio());
  readonly recusas = signal<RecusasDoConteudo | null>(null);
  readonly recusasGerais = signal<readonly string[]>([]);
  readonly recusasDosDocumentos = signal<{
    readonly porDocumento: ReadonlyMap<DocumentoExigidoDoFormulario, RecusasDoDocumento>;
    readonly gerais: readonly string[];
  }>({ porDocumento: new Map(), gerais: [] });
  readonly form = new FormGroup<CabecalhoForm>({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
    descricao: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] }),
    tipoProcessoCodigo: new FormControl('', {
      nonNullable: true,
      validators: validadoresDoCodigo(80),
    }),
  });

  constructor() {
    this.envio.abrir(this.id);
    effect(() => {
      const modelo = this.modelo();
      const esperavaARecarga = untracked(this.aguardandoRecarga);
      // Com envio sem desfecho, o modelo fica como foi enviado até o reenvio.
      if (untracked(this.envio.aguardandoReenvio)) return;
      if (modelo !== null) this.preencher(modelo);
      else if (esperavaARecarga) this.focarTituloSeLivre();
      this.aguardandoRecarga.set(false);
    });
  }

  trocarDocumentos(documentos: readonly DocumentoExigidoDoFormulario[]): void {
    const atual = this.conteudo();
    if (atual !== null) this.conteudo.set({ ...atual, documentosExigidos: documentos });
  }

  /** A releitura falhou: o alerta substitui o formulário e leva o botão focado; o título fica. */
  private focarTituloSeLivre(): void {
    afterNextRender(
      () => {
        if (focoEstaLivre()) this.documento.getElementById('cfg-modelo-titulo')?.focus();
      },
      { injector: this.injector },
    );
  }

  private focarInvalido(): void {
    afterNextRender(
      () => this.documento.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }

  salvar(): boolean {
    const conteudo = this.conteudo();
    const modelo = this.modelo();
    if (this.somenteLeitura() || conteudo === null || modelo === null) return false;
    if (!validarParaEnvio(this.form)) {
      this.focarInvalido();
      return false;
    }
    const enviado = this.conteudoParaGravacao(conteudo, modelo);
    if (enviado !== null) this.enviar(enviado);
    else this.avisarCamposNaoNumericos();
    return enviado === null;
  }

  private conteudoParaGravacao(conteudo: ConteudoDoFormulario, modelo: ModeloFormularioView) {
    const valores =
      this.store.fatosDoEditor().find((fato) => fato.codigo === FATO_DOCUMENTO_IDENTIFICACAO)
        ?.valoresDominio ?? null;
    return conteudoParaEnvio(
      semDadosBasicosInalterados(conteudo, conteudoDoModelo(modelo.conteudo), valores),
    );
  }

  private avisarCamposNaoNumericos(): void {
    this.notifications.warning(
      'Há campos que não são números',
      'Corrija os campos marcados no formulário antes de salvar.',
    );
  }

  private enviar(enviado: NonNullable<ReturnType<typeof conteudoParaEnvio>>): void {
    const comando = this.envio.valoresDoReenvio() ?? this.comandoDeAtualizacao(enviado);
    if (comando === null) return;
    this.salvando.set(true);
    this.api
      .atualizar(this.id, comando, this.envio.contexto(comando))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((resultado) => this.concluirEnvio(resultado, enviado));
  }

  private concluirEnvio(
    resultado: ApiResult<void>,
    enviado: NonNullable<ReturnType<typeof conteudoParaEnvio>>,
  ): void {
    this.salvando.set(false);
    this.envio.concluir(resultado);
    if (resultado.ok) this.concluirGravacao();
    else this.aplicarFalha(resultado.problem, enviado);
  }

  private comandoDeAtualizacao(enviado: NonNullable<ReturnType<typeof conteudoParaEnvio>>) {
    const montado = montarConteudoParaOModelo(enviado);
    if (!montado.completo) {
      this.avisarPendencias(montado.pendencias, montado.faltando);
      return null;
    }
    return { descritivo: this.descritivoDoFormulario(), conteudo: montado.conteudo };
  }

  /** Diz em cada item o que falta e junta tudo no resumo, que recebe o foco; nada é enviado. */
  private avisarPendencias(pendencias: readonly PendenciaDoConteudo[], faltando: string): void {
    if (pendencias.length === 0) {
      this.notifications.warning('Falta uma escolha', `Falta escolher ${faltando}.`);
      return;
    }
    const porItem = new Map<string, string[]>();
    for (const { fatoCodigo, mensagem } of pendencias) {
      porItem.set(fatoCodigo, [...(porItem.get(fatoCodigo) ?? []), mensagem]);
    }
    this.recusas.set({ ...SEM_RECUSAS, porItem });
    const mensagens = pendencias.map((pendencia) => pendencia.mensagem);
    this.recusasGerais.set(mensagens);
    this.notifications.warning('Falta preencher campos', mensagens.join(' '));
    this.focarResumo();
  }

  private descritivoDoFormulario() {
    const v = this.form.getRawValue();
    return {
      nome: v.nome.trim(),
      descricao: v.descricao.trim() || null,
      tipoProcessoCodigo: v.tipoProcessoCodigo || null,
    };
  }

  private concluirGravacao(): void {
    this.notifications.success('Modelo salvo', this.modelo()?.codigo ?? '');
    // Relê o que a API gravou: ela repõe os dados básicos e pode deslocar a ordem.
    this.aguardandoRecarga.set(true);
    this.store.recarregar();
  }

  private preencher(modelo: ModeloFormularioView): void {
    this.conteudo.set(conteudoDoModelo(modelo.conteudo));
    this.recusas.set(null);
    this.recusasGerais.set([]);
    this.recusasDosDocumentos.set({ porDocumento: new Map(), gerais: [] });
    this.form.reset({
      nome: modelo.descritivo.nome,
      descricao: modelo.descritivo.descricao ?? '',
      tipoProcessoCodigo: modelo.descritivo.tipoProcessoCodigo ?? '',
    });
  }

  /**
   * A recusa que aponta um item ou uma página vai para ele; a do cabeçalho, para o campo; o resto —
   * a do grafo, que só cita o fato na mensagem — para o resumo, que recebe o foco.
   */
  private aplicarFalha(problem: ProblemDetails, enviado: ConteudoDoFormulario): void {
    const { deCampo, gerais } = separarCausas(temCausasDeRecusa(problem) ? problem.errors : []);
    const marcouCampo = this.marcarCamposDoCabecalho(problem);
    const recusas = this.distribuirNoConteudo(deCampo, enviado);
    const resumo = [...new Set([...recusas.gerais, ...gerais.map((causa) => causa.message)])];
    this.recusasGerais.set(this.resumoDaRecusa(problem, deCampo.length, resumo));
    if (problem.status >= 500) this.notifications.errorFromProblem(problem);
    if (!marcouCampo) this.focarResumo();
  }

  private distribuirNoConteudo(
    deCampo: ReturnType<typeof separarCausas>['deCampo'],
    enviado: ConteudoDoFormulario,
  ): RecusasDoConteudo {
    const doConteudo = deCampo.filter(
      (erro) => campoDoCabecalho(erro.field) === null && !ehRecusaDeDocumento(erro.field),
    );
    const dosDocumentos = deCampo.filter((erro) => ehRecusaDeDocumento(erro.field));
    const recusas = distribuirRecusas(doConteudo, enviado);
    this.recusas.set(recusas);
    this.recusasDosDocumentos.set(
      distribuirRecusasDosDocumentos(dosDocumentos, enviado.documentosExigidos ?? []),
    );
    return recusas;
  }

  /** Com um campo do cabeçalho recusado, o foco é dele: quem o leva é o acompanhamento do envio. */
  private focarResumo(): void {
    afterNextRender(
      () => this.documento.querySelector<HTMLElement>('#cfg-modelo-resumo')?.focus(),
      { injector: this.injector },
    );
  }

  /** O resumo diz as recusas gerais; sem elas, aponta os campos marcados ou dá o motivo da falha. */
  private resumoDaRecusa(
    problem: ProblemDetails,
    comCampo: number,
    gerais: readonly string[],
  ): readonly string[] {
    if (gerais.length > 0) return gerais;
    if (comCampo > 0) return ['Há recusas nos campos marcados abaixo.'];
    const motivo = this.problemI18n.resolve(problem).title;
    return this.envio.aguardandoReenvio() ? [motivo, AVISO_DO_ENVIO_PENDENTE] : [motivo];
  }

  /**
   * Marca as recusas do cabeçalho e diz se marcou alguma. O texto das demais não serve aqui: elas
   * seguem para os itens, os documentos e o resumo. O envio só parte com o cabeçalho válido, então
   * inválido agora é campo marcado pela recusa.
   */
  private marcarCamposDoCabecalho(problem: ProblemDetails): boolean {
    if (!temCausasDeRecusa(problem)) return false;
    aplicarRecusasDoProblema(problem, this.form, campoDoCabecalho);
    return this.form.invalid;
  }
}

/** O campo do cabeçalho que a recusa aponta, dentro do descritivo: as do conteúdo vêm com o caminho dele. */
function campoDoCabecalho(campo: string): keyof CabecalhoForm | null {
  const campos: readonly (keyof CabecalhoForm)[] = ['nome', 'descricao', 'tipoProcessoCodigo'];
  const doDescritivo = campo.replace(/^descritivo\./iu, '').toLocaleLowerCase('pt-BR');
  return campos.find((nome) => nome.toLocaleLowerCase('pt-BR') === doDescritivo) ?? null;
}
