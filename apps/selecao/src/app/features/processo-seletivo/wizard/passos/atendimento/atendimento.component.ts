import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  Injector,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type ProblemDetails,
  distribuirCausas,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import {
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';
import {
  CondicaoAtendimentoDto,
  RecursoAcessibilidadeDto,
  TipoDeficienciaDto,
} from '@uniplus/shared-data/configuracao';

import { ReferenciaDeAtendimento, ValidacaoDoPasso } from '../../processo-seletivo.models';
import { provePassoDoWizard } from '../../passo-do-wizard';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { gravarNoPasso, RESPOSTA_DESCARTADA } from '../../shared/gravacao/gravacao-no-passo';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { recusaDoServidor } from '../../shared/gravacao/recusa-do-servidor';
import { camposSemValoresOfertados } from '../formulario/problemas-do-formulario';
import { anunciarRemocao, type RemocaoAnunciada } from './anuncio-de-remocao';
import { CatalogosDeAtendimento } from './catalogos-de-atendimento.service';
import {
  aposMarcarCondicao,
  aposMarcarTodas,
  aposRemover,
  comoCondicaoSelecionada,
  ehPcd,
  identificadoresDaOferta,
} from './atendimento-especializado';
import {
  mensagensDaRegraDePcd,
  mensagensDeDadosSemOferta,
} from './mensagens-de-validacao-do-atendimento';
import { ReferenciasRemovidasComponent } from './referencias-removidas.component';
import { mensagemDeRemovidos, referenciasRemovidas } from './referencias-removidas';

const CADASTRO_DO_PROCESSO_PENDENTE: ValidacaoDoPasso = {
  valid: false,
  messages: ['O cadastro do processo precisa estar concluído antes de configurar o atendimento.'],
};

type RemocaoPedida = Omit<RemocaoAnunciada, 'indice'> & { readonly id: string };

/**
 * O atendimento especializado do processo (UNI-REQ-0012), gravada
 * por `PUT …/atendimento-especializado`. As três listas vêm dos cadastros de
 * Configuração — condições, recursos de acessibilidade e tipos de deficiência
 * —, referenciados por id; nenhuma delas é vocabulário local.
 *
 * **A regra do PcD é bicondicional (ADR-0067):** `tipoDeficienciaIds` só é
 * aceito quando a condição de código canônico `PCD` está entre `condicaoIds`
 * (`AtendimentoEspecializado.CodigoCondicaoPcd`), e a condição `PCD`
 * exige ao menos um tipo de deficiência. A tela recusa as duas direções antes
 * de gravar — o `CondicaoAtendimentoDto` não tem campo que vincule condição a
 * tipo de deficiência, então a checagem é por código, não por relação
 * declarada no contrato.
 */
@Component({
  selector: 'sel-step-atendimento',
  standalone: true,
  imports: [
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ReferenciasRemovidasComponent,
    ValorEmConsultaComponent,
  ],
  templateUrl: './atendimento.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [CatalogosDeAtendimento, provePassoDoWizard(AtendimentoPassoComponent)],
})
export class AtendimentoPassoComponent {
  readonly store = inject(ProcessoSeletivoStore);
  readonly catalogos = inject(CatalogosDeAtendimento);
  private readonly cadastro = inject(CadastroInicial);
  private readonly problemI18n = inject(ProblemI18nService);

  readonly erroDeGravacao = signal<string | null>(null);
  readonly recusas = signal(new Map<string, readonly string[]>());

  limparRecusa(campo: string): void {
    this.recusas.update((atuais) => {
      const proximas = new Map(atuais);
      proximas.delete(campo);
      return proximas;
    });
  }

  constructor() {
    this.catalogos.carregar();
    this.assinarConfirmacoes();

    // As rotas do editor reusam a mesma instância ao trocar de processo: sem isto, a recusa de
    // gravação do processo anterior continuaria na tela de um processo que nunca tentou gravar.
    effect(() => {
      this.store.geracao();
      untracked(() => {
        this.erroDeGravacao.set(null);
        this.recusas.set(new Map());
      });
    });
  }

  private assinarConfirmacoes(): void {
    inject(GravacaoDoProcesso, { optional: true })
      ?.gravacaoConfirmadaNaRepeticao.pipe(takeUntilDestroyed())
      .subscribe((aviso) => {
        if (aviso.recurso === 'atendimento') this.concluirGravacao();
      });
  }

  private concluirGravacao(): ValidacaoDoPasso {
    this.recusas.set(new Map());
    this.erroDeGravacao.set(null);
    return { valid: true };
  }

  readonly atendimento = computed(() => this.store.draft().atendimento);

  /*
   * Em consulta, a oferta lida é a gravada: o rascunho guarda o nome de cada referência, e o
   * catálogo vivo, que pode ter removido alguma, não muda o que o processo publicou.
   */
  readonly nomesDasCondicoes = computed(() =>
    this.atendimento().condicoes.map((item) => item.nome),
  );

  readonly nomesDosTiposDeDeficiencia = computed(() =>
    this.atendimento().tiposDeficiencia.map((item) => item.nome),
  );

  readonly nomesDosRecursos = computed(() => this.atendimento().recursos.map((item) => item.nome));

  readonly pcdSelecionada = computed(() =>
    this.atendimento().condicoes.some((item) => ehPcd(item.codigo)),
  );

  readonly catalogoConfirmado = computed(
    () => !this.catalogos.carregando() && this.catalogos.erro() === null,
  );

  readonly condicoesRemovidas = computed(() =>
    referenciasRemovidas(this.atendimento().condicoes, this.catalogos.condicoes()),
  );

  readonly recursosRemovidos = computed(() =>
    referenciasRemovidas(this.atendimento().recursos, this.catalogos.recursos()),
  );

  readonly tiposDeficienciaRemovidos = computed(() =>
    referenciasRemovidas(this.atendimento().tiposDeficiencia, this.catalogos.tiposDeficiencia()),
  );

  readonly todasAsCondicoesSelecionadas = computed(() => {
    const ativas = this.catalogos.condicoes();
    return ativas.length > 0 && ativas.every((item) => this.condicaoMarcada(item.id));
  });

  readonly condicoesParcialmenteSelecionadas = computed(() => {
    const ativas = this.catalogos.condicoes();
    const marcadas = ativas.filter((item) => this.condicaoMarcada(item.id)).length;
    return marcadas > 0 && marcadas < ativas.length;
  });

  readonly todosOsRecursosSelecionados = computed(() => {
    const ativos = this.catalogos.recursos();
    return ativos.length > 0 && ativos.every((item) => this.recursoMarcado(item.id));
  });

  readonly recursosParcialmenteSelecionados = computed(() => {
    const ativos = this.catalogos.recursos();
    const marcados = ativos.filter((item) => this.recursoMarcado(item.id)).length;
    return marcados > 0 && marcados < ativos.length;
  });

  condicaoMarcada(id: string): boolean {
    return this.atendimento().condicoes.some((item) => item.id === id);
  }

  recursoMarcado(id: string): boolean {
    return this.atendimento().recursos.some((item) => item.id === id);
  }

  tipoDeficienciaMarcado(id: string): boolean {
    return this.atendimento().tiposDeficiencia.some((item) => item.id === id);
  }

  toggleCondicao(condicao: CondicaoAtendimentoDto, marcada: boolean): void {
    this.limparRecusa('condicaoids');
    if (!marcada && ehPcd(condicao.codigo)) this.limparRecusa('tipodeficienciaids');
    this.store.patchObjectSection(
      'atendimento',
      aposMarcarCondicao(this.atendimento().condicoes, comoCondicaoSelecionada(condicao), marcada),
    );
  }

  toggleRecurso(recurso: RecursoAcessibilidadeDto, marcado: boolean): void {
    this.limparRecusa('recursoids');
    const atual = this.atendimento().recursos;
    const proximo = marcado
      ? [...atual, { id: recurso.id, nome: recurso.nome }]
      : atual.filter((item) => item.id !== recurso.id);
    this.store.patchObjectSection('atendimento', { recursos: proximo });
  }

  marcarTodasAsCondicoes(marcar: boolean): void {
    this.limparRecusa('condicaoids');
    const alteracao = aposMarcarTodas(
      this.condicoesRemovidas(),
      this.catalogos.condicoes().map(comoCondicaoSelecionada),
      marcar,
    );
    if (alteracao.tiposDeficiencia) this.limparRecusa('tipodeficienciaids');
    this.store.patchObjectSection('atendimento', alteracao);
  }

  marcarTodosOsRecursos(marcar: boolean): void {
    this.limparRecusa('recursoids');
    const removidos = this.recursosRemovidos();
    const proximo = marcar
      ? [
          ...removidos,
          ...this.catalogos.recursos().map((item) => ({ id: item.id, nome: item.nome })),
        ]
      : [...removidos];
    this.store.patchObjectSection('atendimento', { recursos: proximo });
  }

  toggleTipoDeficiencia(tipo: TipoDeficienciaDto, marcado: boolean): void {
    this.limparRecusa('tipodeficienciaids');
    const atual = this.atendimento().tiposDeficiencia;
    const proximo = marcado
      ? [...atual, { id: tipo.id, nome: tipo.nome }]
      : atual.filter((item) => item.id !== tipo.id);
    this.store.patchObjectSection('atendimento', { tiposDeficiencia: proximo });
  }

  readonly anuncio = signal('');

  private readonly injector = inject(Injector);

  private anunciar(removidas: readonly ReferenciaDeAtendimento[], remocao: RemocaoPedida): void {
    const { id, ...restante } = remocao;
    anunciarRemocao(this.anuncio, this.injector, {
      ...restante,
      indice: removidas.findIndex((item) => item.id === id),
    });
  }

  retirarCondicaoDaOferta(id: string): void {
    this.limparRecusa('condicaoids');
    const atual = this.atendimento().condicoes;
    this.anunciar(this.condicoesRemovidas(), {
      id,
      nome: atual.find((item) => item.id === id)?.nome,
      prefixoDoId: 'atend-cond-removida',
      tituloDaSecao: 'atend-secao-condicoes',
    });
    const alteracao = aposRemover(atual, id);
    if (alteracao.tiposDeficiencia) this.limparRecusa('tipodeficienciaids');
    this.store.patchObjectSection('atendimento', alteracao);
  }

  retirarRecursoDaOferta(id: string): void {
    this.limparRecusa('recursoids');
    const atual = this.atendimento().recursos;
    this.anunciar(this.recursosRemovidos(), {
      id,
      nome: atual.find((item) => item.id === id)?.nome,
      prefixoDoId: 'atend-rec-removido',
      tituloDaSecao: 'atend-secao-recursos',
    });
    this.store.patchObjectSection('atendimento', {
      recursos: atual.filter((item) => item.id !== id),
    });
  }

  retirarTipoDeficienciaDaOferta(id: string): void {
    this.limparRecusa('tipodeficienciaids');
    const atual = this.atendimento().tiposDeficiencia;
    this.anunciar(this.tiposDeficienciaRemovidos(), {
      id,
      nome: atual.find((item) => item.id === id)?.nome,
      prefixoDoId: 'atend-tipo-removido',
      tituloDaSecao: 'atend-secao-tipos',
    });
    this.store.patchObjectSection('atendimento', {
      tiposDeficiencia: atual.filter((item) => item.id !== id),
    });
  }

  rotuloDeSituacaoRemovida(): string {
    if (this.catalogos.carregando()) return 'Carregando catálogo…';
    return this.catalogos.erro() !== null ? 'Catálogo indisponível' : 'Removido do cadastro';
  }

  rotuloDeAvanco(): string {
    return 'Gravar e avançar';
  }

  readonly dadosQueDependemDaOferta = computed<readonly string[]>(() =>
    camposSemValoresOfertados(this.store.draft().formulario, this.atendimento()),
  );

  readonly pcdAusenteDoCadastro = computed(
    () => this.catalogoConfirmado() && !this.catalogos.condicaoPcd() && !this.pcdSelecionada(),
  );

  validar(): ValidacaoDoPasso {
    const mensagens = [
      ...mensagensDeDadosSemOferta(this.dadosQueDependemDaOferta()),
      ...mensagensDaRegraDePcd(this.atendimento().tiposDeficiencia.length, this.pcdSelecionada()),
      ...this.mensagensDeRemovidosQuandoConfiavel(),
    ];
    return mensagens.length > 0 ? { valid: false, messages: mensagens } : { valid: true };
  }

  private mensagensDeRemovidosQuandoConfiavel(): string[] {
    return this.catalogoConfirmado() ? this.mensagensDeRemovidos() : [];
  }

  private mensagensDeRemovidos(): string[] {
    return [
      mensagemDeRemovidos('a condição', 'as condições', this.condicoesRemovidas(), 'feminino'),
      mensagemDeRemovidos('o recurso', 'os recursos', this.recursosRemovidos(), 'masculino'),
      mensagemDeRemovidos(
        'o tipo de deficiência',
        'os tipos de deficiência',
        this.tiposDeficienciaRemovidos(),
        'masculino',
      ),
    ].filter((mensagem): mensagem is string => mensagem !== undefined);
  }

  async persistir(): Promise<ValidacaoDoPasso> {
    const processoId = this.store.processoSeletivoId();
    if (processoId === null) return CADASTRO_DO_PROCESSO_PENDENTE;

    this.recusas.set(new Map());
    const conferencia = this.validar();
    if (!conferencia.valid) return conferencia;

    this.erroDeGravacao.set(null);
    return gravarNoPasso(this.store, () => this.gravar(processoId));
  }

  private async gravar(processoId: string): Promise<ValidacaoDoPasso> {
    const geracao = this.store.geracao();
    const resultado = await this.cadastro.definirAtendimentoEspecializado(
      processoId,
      identificadoresDaOferta(this.atendimento()),
    );

    // O editor pode ter passado a outro processo enquanto o comando corria.
    if (geracao !== this.store.geracao()) return RESPOSTA_DESCARTADA;
    if (resultado.ok) return this.concluirGravacao();

    return this.apresentarRecusa(resultado.problem);
  }

  private campoDaRecusa(campo: string): string | null {
    const nome = campo.toLowerCase();
    return (
      ['condicaoids', 'recursoids', 'tipodeficienciaids'].find(
        (chave) => nome === chave || nome.startsWith(chave + '['),
      ) ?? null
    );
  }

  private apresentarRecusa(problema: ProblemDetails): ValidacaoDoPasso {
    // Na falha do servidor (5xx) as causas não descrevem o que a pessoa preencheu.
    const causas = problema.status >= 500 ? [] : (problema.errors ?? []);
    const { porCampo, gerais } = distribuirCausas(causas, (c) => this.campoDaRecusa(c));
    this.recusas.set(
      new Map(
        [...porCampo].map(([campo, causas]) => [campo, [...new Set(causas.map((c) => c.message))]]),
      ),
    );
    const mensagens = [...new Set(gerais.map((c) => c.message))];
    if (!causas.length) mensagens.push(this.problemI18n.resolve(problema).title);
    this.erroDeGravacao.set(mensagens.join(' ') || null);
    if (!mensagens.length) mensagens.push('Confira os campos indicados.');
    return recusaDoServidor(problema, mensagens);
  }
}
