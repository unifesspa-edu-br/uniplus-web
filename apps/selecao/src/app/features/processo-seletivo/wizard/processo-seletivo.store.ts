import { provaPresencialDe } from './shared/hidratacao/hidratacao-da-prova-presencial';
import { unidadesDasBancasDe } from './shared/hidratacao/hidratacao-do-cronograma';
import { reiniciarAuxiliaresDosPassos } from './reiniciar-auxiliares-dos-passos';
import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import type { DocumentoAPublicarDto, ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import type { StepStatus } from '@uniplus/shared-ui/components';
import { ROTULOS_DOS_PASSOS } from './processo-seletivo.data';
import { OfertaNoServidor } from './oferta-no-servidor';
import type { AplicacaoEmAberto } from './passos/formulario/modelo-de-formulario';
import { ErroDoPasso, FalhaDeLeitura, WizardDraft } from './processo-seletivo.models';
import { ClassificacaoNoServidor } from './classificacao-no-servidor';
import {
  hidratarProcesso,
  registrarGravadoLido,
  registrarVagasGravadas,
} from './leituras-do-servidor';
import {
  concorrenciaDuplaAplicavel,
  modalidadesOferecidas,
  mesmasModalidades,
} from './modalidades-do-processo';
import { rascunhoInicial } from './rascunho-inicial';
import { motivoDeSomenteLeitura, processoForaDeRascunho } from './somente-leitura';
import { descricaoDoPasso } from './descricao-do-passo';
import { CamposPostosPelasExigencias } from './shared/campos-postos-pelas-exigencias';
import { GravacaoDoProcesso } from './shared/gravacao/gravacao-do-processo';
const INDICE_DO_CRONOGRAMA = ROTULOS_DOS_PASSOS.indexOf('Cronograma');

@Injectable()
export class ProcessoSeletivoStore {
  private readonly gravacaoDoProcesso = inject(GravacaoDoProcesso, { optional: true });
  readonly releituraPendente = signal(false);
  readonly totalDePassos = ROTULOS_DOS_PASSOS.length;
  readonly labels = ROTULOS_DOS_PASSOS;
  readonly passoAtual = signal(0);
  readonly passosVisitados = signal<ReadonlySet<number>>(new Set([0]));
  readonly passosConcluidos = signal<ReadonlySet<number>>(new Set());
  readonly draft = signal<WizardDraft>(rascunhoInicial());
  /** Mensagens do erro do step ativo e as referências ao suporte, juntas. `null` indica sem erro. */
  readonly erroDoPasso = signal<ErroDoPasso | null>(null);
  /**
   * Id do Processo Seletivo já criado na API. `null` enquanto o cadastro
   * inicial não foi persistido.
   */
  readonly processoSeletivoId = signal<string | null>(null);
  /** Mutação em curso — usado para impedir disparo duplo e travar a navegação. */
  readonly salvando = signal(false);
  /**
   * Trava adicional a `salvando()` para uma orquestração que grava MAIS de um passo em sequência
   * (hoje só `ProcessoSeletivoPage.publicar()`). Cada `persistir()` solta `salvando` ao terminar,
   * e o intervalo até o passo seguinte liberava o stepper e os campos: o operador podia navegar e
   * editar antes da recarga do checklist, e a confirmação comparava contra um checklist que já não
   * descrevia o rascunho. Ver `operacaoEmAndamento`.
   */
  readonly travamentoDeOrquestracao = signal(false);
  /**
   * Uma criação ficou sem resposta definitiva (rede ou 5xx): o servidor pode
   * tê-la executado. A retentativa repete o mesmo comando, então alterar o
   * rascunho agora só faria a tela divergir do que existe no servidor.
   */
  readonly criacaoIndefinida = signal(false);
  /** Documentos exigidos só no rascunho: o servidor ainda não tem o formulário de uma fase deles. */
  readonly documentosExigidosAguardandoFormulario = signal(false);
  /**
   * Detalhe como o servidor o devolveu, preservado **inteiro**
   * O rascunho é buffer de edição e só carrega as
   * dimensões que já têm tela; as demais — etapas, distribuição de vagas,
   * cronograma, atendimento e as outras — vivem aqui até o adaptador
   * passar a editá-las. Guardar só o que o wizard sabe editar
   * perderia silenciosamente o resto do agregado.
   */
  readonly remoteSnapshot = signal<ProcessoSeletivoDto | null>(null);
  readonly algoritmoGravado = linkedSignal(
    () => this.remoteSnapshot()?.algoritmoContagemPrazo != null,
  );
  readonly fasesGravadas = linkedSignal<ReadonlySet<string>>(
    () =>
      new Set((this.remoteSnapshot()?.cronogramaFases ?? []).map((fase) => fase.tipoFase.origemId)),
  );
  readonly unidadesDasBancasGravadas = linkedSignal(() =>
    unidadesDasBancasDe(this.remoteSnapshot()),
  );
  /** Oferta lida do servidor, inclusive após a gravação das vagas. */
  readonly oferta = new OfertaNoServidor();
  /**
   * O número de opções de curso como o servidor o tem, na leitura mais recente do processo. Dele
   * sai a ordem das gravações do passo Vagas: o servidor recusa a distribuição com menos ofertas
   * que o número gravado. `null` é "nunca declarado".
   */
  readonly identificadorGravado = linkedSignal<string | null | undefined>(
    () => this.remoteSnapshot()?.identificadorLegivel ?? null,
  );
  /** O município como o servidor o tem; `undefined` quando uma gravação ficou sem resposta. */
  readonly localidadeGravada = linkedSignal<WizardDraft['identificacao']['localidade'] | undefined>(
    () => this.remoteSnapshot()?.localidade ?? null,
  );
  readonly provaPresencialGravada = signal<ReturnType<typeof provaPresencialDe> | null>(null);
  readonly opcoesDeCursoGravadas = signal<number | null>(null);
  /** Uma gravação ficou sem resposta conclusiva: o que o servidor tem só uma releitura diz. */
  readonly vagasGravadasDefasadas = signal(false);
  /** Leitura do detalhe em curso — a tela não mostra wizard nem erro ainda. */
  readonly hidratando = signal(false);
  /**
   * A leitura por URL falhou. `motivo` decide o que a tela oferece: um id que
   * não corresponde a processo algum não tem retentativa útil, uma falha de
   * rede tem. Em nenhum caso vira rascunho vazio — abrir um cadastro
   * novo sob o id de outro processo é pior do que não abrir nada.
   */
  readonly falhaDeLeitura = signal<FalhaDeLeitura | null>(null);
  /**
   * Os campos que ESTA sessão acrescentou ao formulário por causa de uma exigência — memória de
   * quem entrou sozinho, e por isso pode sair sozinho quando a exigência que o pediu deixar de
   * existir. Campo declarado à mão, ou vindo da configuração gravada, nunca entra aqui.
   *
   * Vive no store porque dois passos acrescentam: o formulário, ao reconciliar, e o cronograma,
   * ao gravar um gatilho que pressupõe um dado. Guardada só no formulário, a que o cronograma
   * punha ficava sem dono — o campo sobrevivia à remoção do gatilho, e a inscrição seguia
   * coletando dado pessoal sem finalidade declarada.
   */
  readonly camposPostosPelasExigencias = signal(CamposPostosPelasExigencias.vazia());
  /**
   * As aplicações de modelo sem desfecho conhecido, por código de formulário. O rascunho ainda é o de antes:
   * gravá-lo passaria por cima da cópia. Fica no store para sobreviver à troca de passo.
   */
  readonly aplicacoesDeModeloEmAberto = signal<ReadonlyMap<string, AplicacaoEmAberto>>(new Map());
  readonly documentosParaEscolha = signal<readonly DocumentoAPublicarDto[]>([]);

  /**
   * A leitura dos documentos falhou, mas o processo foi lido: o editor segue
   * utilizável. O aviso precisa chegar ao passo de identificação — sem ele, um
   * controle de upload vazio faz o operador concluir que não há edital anexado
   * e enviar outro, criando um segundo documento imutável.
   */
  readonly avisoDocumentos = signal<string | null>(null);
  readonly classificacao = new ClassificacaoNoServidor();

  /**
   * Muda sempre que o editor passa a tratar de outro processo — por limpeza ou
   * por hidratação de um id diferente.
   *
   * A página do editor sobrevive à troca de endereço (as duas rotas declaram a
   * mesma `reuseKey`), e com ela sobrevivem os componentes de passo e as
   * operações que eles deixaram em voo. Um upload ou uma releitura de
   * documentos disparados para o processo anterior ainda respondem, e sem esta
   * marca escreveriam no processo que está em tela agora — vinculando a ele um
   * edital que é de outro. Quem faz trabalho assíncrono captura a geração antes
   * e descarta o resultado se ela tiver mudado.
   */
  readonly geracao = signal(0);

  /**
   * Depois de criado, nome, tipo, unidade administradora e origem dos candidatos não
   * podem mais ser alterados: o contrato não expõe atualização deles. Município e
   * identificador legível têm operação própria. Vale também enquanto uma criação
   * inconclusiva aguarda retentativa — inclusive para o tipo, escolhido no passo 1.
   */
  readonly cadastroInicialCongelado = computed(
    () => this.processoSeletivoId() !== null || this.salvando() || this.criacaoIndefinida(),
  );

  /**
   * `true` entre um `POST …/publicacao` que devolveu `204` e a releitura de
   * `GET /{id}` que confirmaria o novo status — quando essa releitura falha
   * (rede, 5xx transitório), a publicação já pode ter acontecido de forma
   * irreversível no servidor, mas `remoteSnapshot()` ainda mostra o status
   * antigo. Sem este sinal, `edicaoPermitida()` confiaria nesse status
   * desatualizado e destravaria a edição sobre um processo possivelmente já
   * publicado. `hidratar()` é quem limpa: qualquer
   * releitura que chegue ao fim traz verdade nova o bastante para o status
   * decidir sozinho de novo.
   */
  readonly publicacaoNaoConfirmada = signal(false);

  /**
   * Código do tipo de fase da fase que o passo Cronograma deve abrir ao ser mostrado — o destino de
   * quem chega de uma recusa que cita a fase. O Cronograma o consome e o limpa.
   */
  readonly faseEmFoco = signal<string | null>(null);
  readonly campoDasVagasEmFoco = signal<'momento' | 'preenchimento' | null>(null);
  readonly cronogramaVisivel = computed(() => this.passoAtual() === INDICE_DO_CRONOGRAMA);
  /** Leva ao passo Cronograma já na fase citada. */
  irParaFase(codigo: string): void {
    if (this.operacaoEmAndamento()) return;
    this.faseEmFoco.set(codigo);
    this.goTo(INDICE_DO_CRONOGRAMA);
  }

  /**
   * Só o rascunho aceita edição: processo publicado muda por retificação, que
   * ainda não tem tela. Liberar um único status também impede que um status
   * novo abra a edição por omissão.
   *
   * Sem detalhe nada é bloqueado: processo em criação ainda não tem status.
   */
  readonly edicaoPermitida = computed(
    () => !this.publicacaoNaoConfirmada() && !this.processoForaDeRascunho(),
  );
  /** Em rascunho, sem criação inconclusiva; a publicação confere durante a gravação. */
  readonly declaracaoDaIdentificacaoPermitida = computed(
    () => this.edicaoPermitida() && !this.criacaoIndefinida(),
  );

  /**
   * O servidor disse que o processo saiu do rascunho. É o único dado que encerra a edição de
   * vez: `publicacaoNaoConfirmada` também a bloqueia, mas o resultado é desconhecido e o processo
   * pode ainda estar em rascunho.
   */
  readonly processoForaDeRascunho = computed(() => processoForaDeRascunho(this.remoteSnapshot()));

  /**
   * O processo não admite mutação, e os passos mostram o que está gravado como texto, não
   * como formulário desabilitado. A gravação em curso não entra aqui: os campos continuam
   * campos enquanto ela termina, só não aceitam digitação (`aceitaEdicao`).
   */
  readonly emConsulta = computed(() => !this.edicaoPermitida());

  /** `salvando()` OU uma orquestração de vários passos em curso — ver `travamentoDeOrquestracao`. */
  readonly operacaoEmAndamento = computed(() => this.salvando() || this.travamentoDeOrquestracao());

  /**
   * Um passo aceita digitação quando o processo admite mutação e nenhuma
   * gravação está em curso — alterar durante o comando faria o rascunho
   * divergir do que o servidor recebeu. São duas razões para o mesmo efeito,
   * resolvidas aqui para que nenhum passo repita a conjunção.
   */
  readonly aceitaEdicao = computed(
    () =>
      this.edicaoPermitida() &&
      !this.operacaoEmAndamento() &&
      !this.gravacaoDoProcesso?.gravacaoSemResposta() &&
      !this.releituraPendente(),
  );
  /** O controle aceita digitação — além de declarável, nenhuma gravação em curso. */
  readonly identificacaoEditavel = computed(
    () => this.declaracaoDaIdentificacaoPermitida() && this.aceitaEdicao(),
  );
  readonly motivoDeSomenteLeitura = computed(() =>
    motivoDeSomenteLeitura(this.remoteSnapshot()?.situacao.codigo, this.publicacaoNaoConfirmada()),
  );
  private readonly vagas = computed(() => this.draft().vagas);
  readonly modalidadesOferecidas = computed(() => modalidadesOferecidas(this.vagas()), {
    equal: mesmasModalidades,
  });
  readonly modalidadesDoProcesso = computed(() => this.modalidadesOferecidas().codigos);
  readonly concorrenciaDuplaAplicavel = computed(() =>
    concorrenciaDuplaAplicavel(this.modalidadesDoProcesso()),
  );
  readonly currentLabel = computed(() => this.labels[this.passoAtual()]);
  readonly currentMeta = computed(() => descricaoDoPasso(this.passoAtual(), this.labels));
  readonly progress = computed(() => ((this.passoAtual() + 1) / this.totalDePassos) * 100);
  readonly isFirst = computed(() => this.passoAtual() === 0);
  readonly isLast = computed(() => this.passoAtual() === this.totalDePassos - 1);

  goTo(index: number): void {
    // Trocar de passo durante a gravação faria o avanço partir do índice novo:
    // o comando conclui e o `next()` seguinte marca como concluído um passo que
    // ninguém preencheu. `operacaoEmAndamento()`, não só `salvando()`: uma
    // orquestração de vários passos (`publicar()`) também precisa travar a
    // navegação pela janela inteira, não só enquanto CADA passo individual
    // está com sua própria chamada em voo.
    if (this.operacaoEmAndamento()) return;

    if (index < 0 || index >= this.totalDePassos) return;
    this.passoAtual.set(index);
    this.passosVisitados.update((current) => new Set(current).add(index));
  }

  next(): boolean {
    if (this.erroDoPasso()) return false;
    const current = this.passoAtual();
    if (current >= this.totalDePassos - 1) return false;
    this.passosConcluidos.update((steps) => new Set(steps).add(current));
    this.goTo(current + 1);
    return true;
  }

  /** Define o erro do step ativo, mensagens e referências juntas (null limpa as duas). */
  definirErroDoPasso(erro: ErroDoPasso | null): void {
    this.erroDoPasso.set(erro);
  }

  /**
   * Substitui o conjunto de passos concluídos pelo resultado de uma validação
   * completa do rascunho. Como a navegação é livre, um passo pode ter sido
   * concluído e depois invalidado — ou preenchido sem nunca passar por
   * "Próximo" —, e só a validação de todos reconcilia o progresso exibido.
   */
  syncCompleted(completed: Iterable<number>): void {
    this.passosConcluidos.set(new Set(completed));
  }

  previous(): void {
    this.goTo(this.passoAtual() - 1);
  }

  status(index: number): StepStatus {
    if (index === this.passoAtual()) return 'active';
    if (this.passosConcluidos().has(index)) return 'done';
    if (this.passosVisitados().has(index)) return 'pending';
    return 'unvisited';
  }

  /**
   * Edição do rascunho pelos passos. Fora de rascunho o servidor recusa
   * qualquer gravação, e deixar o rascunho local mudar assim mesmo faria a
   * revisão exibir valores que o avanço descarta — a tela passaria a descrever
   * um processo que não existe.
   *
   * A hidratação não passa por aqui: ela projeta o que o servidor devolveu, e
   * é o que precisa continuar chegando em qualquer status.
   */
  patchSection<K extends keyof WizardDraft>(section: K, value: WizardDraft[K]): void {
    if (!this.edicaoPermitida()) return;
    this.draft.update((draft) => ({ ...draft, [section]: value }));
  }

  /** Várias seções numa só escrita, para o rascunho nunca mostrar uma já mudada e a outra não. */
  patchSections(patch: Partial<WizardDraft>): void {
    if (!this.edicaoPermitida()) return;
    this.draft.update((draft) => ({ ...draft, ...patch }));
  }

  /** Ver `patchSection` quanto ao bloqueio fora de rascunho. */
  patchObjectSection<K extends keyof WizardDraft>(
    section: K,
    patch: Partial<WizardDraft[K]>,
  ): void {
    if (!this.edicaoPermitida()) return;
    this.aplicarPatch(section, patch);
  }

  /**
   * Projeta no rascunho o que veio do servidor. Não passa pelo bloqueio de
   * edição: o que o servidor devolve descreve o processo, e é o que precisa
   * continuar chegando quando ele está apenas para consulta. Sem esta
   * separação, um processo publicado com edital confirmado anunciaria
   * "nenhum arquivo adicionado" e perderia a ação de abrir o edital.
   *
   * Vale também para a escolha entre documentos confirmados: ela decide qual
   * documento a tela apresenta, não altera nada no servidor.
   */
  projetarSecao<K extends keyof WizardDraft>(section: K, patch: Partial<WizardDraft[K]>): void {
    this.aplicarPatch(section, patch);
  }

  private aplicarPatch<K extends keyof WizardDraft>(
    section: K,
    patch: Partial<WizardDraft[K]>,
  ): void {
    const current = this.draft()[section];
    if (Array.isArray(current) || typeof current !== 'object' || current === null) {
      throw new Error(`A seção ${String(section)} não aceita patch de objeto.`);
    }
    this.draft.update((draft) => ({
      ...draft,
      [section]: { ...(draft[section] as object), ...patch },
    }));
  }

  reset(): void {
    this.gravacaoDoProcesso?.descartar();
    this.releituraPendente.set(false);
    this.reiniciarNavegacao();
    this.reiniciarGravacaoELeitura();
    reiniciarAuxiliaresDosPassos(this);
    this.classificacao.reiniciar();
    this.geracao.update((valor) => valor + 1);
  }

  private reiniciarNavegacao(): void {
    this.passoAtual.set(0);
    this.passosVisitados.set(new Set([0]));
    this.passosConcluidos.set(new Set());
    this.draft.set(rascunhoInicial());
    this.erroDoPasso.set(null);
  }

  private reiniciarGravacaoELeitura(): void {
    this.processoSeletivoId.set(null);
    this.salvando.set(false);
    this.travamentoDeOrquestracao.set(false);
    this.criacaoIndefinida.set(false);
    this.publicacaoNaoConfirmada.set(false);
    this.vagasGravadasDefasadas.set(false);
    this.hidratando.set(false);
    this.falhaDeLeitura.set(null);
  }

  hidratar(dto: ProcessoSeletivoDto): void {
    hidratarProcesso(this, dto);
  }

  registrarGravadoLido(dto: ProcessoSeletivoDto): void {
    registrarGravadoLido(this, dto);
  }

  registrarVagasGravadas(dto: ProcessoSeletivoDto): void {
    registrarVagasGravadas(this, dto);
  }
}
