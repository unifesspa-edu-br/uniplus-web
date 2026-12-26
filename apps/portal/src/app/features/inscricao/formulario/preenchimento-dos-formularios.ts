import {
  Injectable,
  Injector,
  type Signal,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { ehCampoDeDocumento } from '@uniplus/shared-inscricao/formulario';
import type { StepItem } from '@uniplus/shared-ui/components';
import type {
  ErroDoServidor,
  FormularioDoCandidatoComponent,
  PendenciaDaSecao,
  SimulacaoDoFormulario,
} from '@uniplus/shared-inscricao/formulario';

import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { EscolhaDoCurso } from './escolha-do-curso';
import { juntarSimulacoes, tituloDoFormulario } from './formularios-da-inscricao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { type FormularioParaGravar } from './gravacao-da-inscricao.tipo';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import {
  type RecusaNoFormulario,
  recusasPorFormulario,
  documentosDasRecusas,
} from './recusas-por-formulario';
import type { FormularioParaReavaliar } from './reavaliacao-da-inscricao';

type Instancia = FormularioDoCandidatoComponent;

/** Uma pendência de seção, com o formulário a que a seção pertence. */
export type PendenciaDoFormulario = PendenciaDaSecao['itens'][number] & {
  readonly chave: string;
  readonly titulo: string;
  readonly formularioCodigo: string;
  readonly formularioTitulo: string;
};

/** Uma recusa do envio com o formulário dela, para o resumo de erros. */
export interface RecusaDoResumo extends RecusaNoFormulario {
  readonly formularioTitulo: string;
  readonly chave: string;
}

const SEM_RECUSAS: readonly ErroDoServidor[] = [];

/**
 * O que o candidato já fez em cada formulário e onde ele está: o formulário atual, as pendências e as
 * recusas por formulário. Todos os formulários da lista ficam montados ao mesmo tempo, cada um numa
 * instância do componente, que guarda o rascunho dele; a junção das respostas é calculada a cada leitura,
 * nunca guardada. Cada instância é identificada pelo código do formulário no processo. Provido pela página.
 */
@Injectable()
export class PreenchimentoDosFormularios implements FormularioParaGravar, FormularioParaReavaliar {
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly gravacao = inject(GravacaoDaInscricao);
  private readonly avaliacao = inject(AvaliacaoDaInscricaoEstado);
  private readonly escolhaDoCurso = inject(EscolhaDoCurso);
  private readonly injector = inject(Injector);
  private readonly fonte = signal<Signal<readonly Instancia[]> | null>(null);

  /** As instâncias na ordem da lista da API; só as que já estão na tela. */
  private readonly instancias = computed(() => {
    const porCodigo = new Map(
      (this.fonte()?.() ?? []).flatMap((i) => {
        const codigo = i.noProcesso()?.codigo;
        return codigo ? [[codigo, i] as const] : [];
      }),
    );
    return this.leitura.formularios().flatMap((f) => porCodigo.get(f.formulario.codigo) ?? []);
  });

  /** O código do formulário aberto, preservado durante uma nova leitura. */
  readonly ativo = linkedSignal({
    source: () => this.leitura.formularios(),
    computation: (formularios, anterior): string | null => {
      if (formularios.length === 0) return anterior?.value ?? null;
      const codigos = formularios.map((f) => f.formulario.codigo);
      return anterior?.value && codigos.includes(anterior.value)
        ? anterior.value
        : (codigos[0] ?? null);
    },
  });

  /** Todos os formulários da lista já estão na tela. */
  readonly pronto = computed(
    () =>
      this.instancias().length > 0 &&
      this.instancias().length === this.leitura.formularios().length,
  );

  readonly noUltimoPasso = computed(() => {
    const ultimo = this.instancias().at(-1);
    return this.pronto() && !!ultimo && codigoDe(ultimo) === this.ativo() && ultimo.naUltimaSecao();
  });

  readonly simulacao = computed<SimulacaoDoFormulario>(() =>
    juntarSimulacoes(this.instancias().map((i) => i.simulacao())),
  );

  readonly termosAceitosPorFormulario = computed<ReadonlyMap<string, readonly string[]>>(
    () => new Map(this.instancias().map((i) => [codigoDe(i), i.termosAceitos()])),
  );

  readonly pendencias = computed<readonly PendenciaDoFormulario[]>(() =>
    this.instancias().flatMap((i) =>
      i.pendenciasPorSecao().flatMap((p) =>
        p.itens.map((item) => ({
          ...item,
          chave: p.chave,
          titulo: p.titulo,
          formularioCodigo: codigoDe(i),
          formularioTitulo: this.titulosDosFormularios().get(codigoDe(i)) ?? '',
        })),
      ),
    ),
  );

  private readonly simulacaoDasRecusas = linkedSignal({
    source: () => this.gravacao.errosDoServidor(),
    computation: () => untracked(() => this.simulacao()),
  });

  private readonly documentosDasRecusas = documentosDasRecusas(
    this.gravacao.errosDoServidor,
    () => this.avaliacao.naTela()?.documentos,
  );

  private readonly recusas = computed(() =>
    recusasPorFormulario(this.gravacao.errosDoServidor(), {
      formularios: this.leitura.formularios().map((f) => f.formulario),
      documentos: this.documentosDasRecusas(),
      simulacao: this.simulacaoDasRecusas(),
      simulacaoAtual: this.simulacao(),
    }),
  );
  readonly recusasGerais = computed(() => this.recusas().gerais);
  /**
   * As listas que cada formulário recebe. A avaliação muda a cada resposta e refaz a distribuição; sem o
   * servidor recusar de novo, cada formulário mantém a lista que já tinha enquanto o conteúdo dela for o
   * mesmo, porque o formulário lê uma lista nova como recusa nova. Uma recusa nova, ainda que igual,
   * chega como lista nova.
   */
  private readonly listasDasRecusas = linkedSignal<
    {
      erros: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[];
      porFormulario: ReadonlyMap<string, readonly ErroDoServidor[]>;
    },
    ReadonlyMap<string, readonly ErroDoServidor[]>
  >({
    source: () => ({
      erros: this.gravacao.errosDoServidor(),
      porFormulario: this.recusas().porFormulario,
    }),
    computation: ({ erros, porFormulario }, anterior) => {
      if (anterior?.source.erros !== erros) return porFormulario;
      return new Map(
        [...porFormulario].map(([codigo, lista]) => {
          const antes = anterior.value.get(codigo);
          return [codigo, antes && mesmosErrosDoServidor(antes, lista) ? antes : lista];
        }),
      );
    },
  });
  /** O formulário da recusa foi escolhido e ainda não apareceu: quem pede ação nele espera a tela. */
  private abrindoPorRecusa = false;
  /**
   * A entrega com recusa de documento e nenhuma que um formulário mostre: o foco cabe ao resumo, para a
   * pessoa chegar à mensagem.
   */
  readonly entregaSemFormulario = linkedSignal({
    source: () => this.gravacao.errosDoServidor(),
    computation: (erros) =>
      erros.some((e) => ehCampoDeDocumento(e.campo)) &&
      untracked(() => this.formularioDaPrimeiraRecusa()) === null
        ? erros
        : null,
  });
  /** As recusas que já podem chegar aos formulários: só depois de o formulário da primeira aparecer. */
  private readonly recusasLiberadas = signal<readonly unknown[]>([]);
  /** Os formulários já abertos desde as recusas: só eles as recebem, e o foco não vai a formulário oculto. */
  private readonly abertosComRecusas = signal<ReadonlySet<string>>(new Set());

  /**
   * As recusas que ainda valem, na ordem do resumo. Quem diz se uma recusa vale é a instância do formulário
   * dela, que a descarta quando a resposta muda; aqui só se confere, sem guardar cópia.
   */
  private readonly recusasVigentes = computed(() => {
    if (!this.recusasEntregues()) return [];
    const instancias = new Map(this.instancias().map((i) => [codigoDe(i), i]));
    return this.recusas().itens.filter(
      (r) => r.destino.tipo === 'sem-localizacao' || this.aindaVale(r, instancias),
    );
  });

  /** O formulário que ainda não recebeu a recusa só sabe dizer se a causa dela foi resolvida. */
  private aindaVale(
    recusa: RecusaNoFormulario,
    instancias: ReadonlyMap<string, FormularioDoCandidatoComponent>,
  ): boolean {
    const instancia = instancias.get(recusa.formularioCodigo);
    if (!this.recebeRecusas(recusa.formularioCodigo)) {
      return instancia?.recusaAindaVale(recusa.campo) ?? true;
    }
    return (instancia?.errosVigentes() ?? []).some(
      (e) => e.campo === recusa.campo && e.mensagem === recusa.mensagem,
    );
  }

  /** As recusas do envio que ainda valem, com o formulário e o nome do campo, para o resumo de erros. */
  readonly resumoDasRecusas = computed<readonly RecusaDoResumo[]>(() => {
    const titulos = this.titulosDosFormularios();
    const repeticoes = new Map<string, number>();
    return this.recusasVigentes().map((r) => {
      const base = JSON.stringify([r.campo, r.mensagem]);
      const numero = repeticoes.get(base) ?? 0;
      repeticoes.set(base, numero + 1);
      return {
        ...r,
        chave: JSON.stringify([r.campo, r.mensagem, numero]),
        formularioTitulo: titulos.get(r.formularioCodigo) ?? '',
      };
    });
  });

  private readonly titulosDosFormularios = computed(
    () =>
      new Map(
        this.leitura
          .formularios()
          .map((f) => [f.formulario.codigo, tituloDoFormulario(f.formulario)]),
      ),
  );

  constructor() {
    effect(() => {
      const erros = this.gravacao.errosDoServidor();
      untracked(() => this.liberarAsRecusas(erros));
    });
    effect(() => {
      const aberto = this.ativo();
      if (!this.recusasEntregues() || aberto === null) return;
      untracked(() => this.abertosComRecusas.update((abertos) => new Set(abertos).add(aberto)));
    });
  }

  /**
   * A escolha do formulário: cada um com a posição entre os formulários, a pendência e a recusa, sem
   * depender só de cor. Sem seção por concluir, o formulário conta como concluído.
   */
  readonly escolha = computed<readonly StepItem[]>(() => {
    const formularios = this.leitura.formularios();
    return formularios.map((f, indice) => {
      const codigo = f.formulario.codigo;
      const concluido = !this.instanciaDe(codigo)?.conferencia.chavesSemConclusao().size;
      return {
        chave: codigo,
        rotulo: `Formulário ${indice + 1} de ${formularios.length}: ${tituloDoFormulario(f.formulario)}`,
        status: codigo === this.ativo() ? 'active' : concluido ? 'done' : 'pending',
        concluido,
        comErro: this.temRecusaNo(codigo),
      };
    });
  });

  private instanciaDe(codigo: string): Instancia | undefined {
    return this.instancias().find((i) => codigoDe(i) === codigo);
  }

  private temRecusaNo(codigo: string): boolean {
    return this.recusasVigentes().some(
      (r) => r.destino.tipo !== 'sem-localizacao' && r.formularioCodigo === codigo,
    );
  }

  /** Passa a acompanhar as instâncias da página, que só existem depois de a inscrição carregar. */
  acompanhar(instancias: Signal<readonly Instancia[]>): void {
    this.fonte.set(instancias);
  }

  haArquivoEmVerificacao(): boolean {
    return this.instancias().some((i) => i.haArquivoEmVerificacao());
  }

  aguardaVerificacaoDosDocumentos(): boolean {
    return this.instancias().some((i) => i.aguardaVerificacaoDosDocumentos());
  }

  /**
   * Como no envio: sem pendência em nenhum formulário, conclui as seções de todos. Com pendência, não
   * conclui nenhuma e leva ao primeiro formulário que a tem. Devolve quantas pendências há.
   */
  concluirTodas(): number {
    const pendencias = this.pendencias();
    if (pendencias.length === 0) {
      this.instancias().forEach((i) => i.conferencia.concluirTodas());
      return 0;
    }
    this.irAoFormulario(pendencias[0].formularioCodigo);
    return pendencias.length;
  }

  irAPrimeiraPendencia(): void {
    const primeira = this.instancias().find(
      (instancia) =>
        instancia.pendenciasPorSecao().length > 0 || instancia.aguardaVerificacaoDosDocumentos(),
    );
    if (primeira)
      this.irAoFormulario(codigoDe(primeira), (i) => i.conferencia.irAPrimeiraPendencia());
  }

  private recusasEntregues(): boolean {
    return this.recusasLiberadas() === this.gravacao.errosDoServidor();
  }

  /** As recusas que o formulário de código dado mostra, depois de ele ser aberto. */
  recusasDe(codigo: string): readonly ErroDoServidor[] {
    if (!this.recebeRecusas(codigo)) return SEM_RECUSAS;
    return this.listasDasRecusas().get(codigo) ?? SEM_RECUSAS;
  }

  /** A entrega que o formulário de código dado recebeu; indefinida enquanto ele não a recebe. */
  entregaDasRecusasA(codigo: string): unknown {
    return this.recebeRecusas(codigo) ? this.gravacao.errosDoServidor() : undefined;
  }

  private recebeRecusas(codigo: string): boolean {
    if (!this.recusasEntregues()) return false;
    return codigo === this.ativo() || this.abertosComRecusas().has(codigo);
  }

  /**
   * A primeira recusa decide o formulário aberto. As recusas só chegam aos formulários depois de ele
   * aparecer, para o componente levar o foco ao campo num formulário à vista.
   */
  private liberarAsRecusas(erros: readonly Pick<ErroDoServidor, 'campo' | 'mensagem'>[]): void {
    this.abertosComRecusas.set(new Set());
    const primeiro = this.formularioDaPrimeiraRecusa();
    const liberar = (): void => {
      this.abrindoPorRecusa = false;
      this.recusasLiberadas.set(erros);
    };
    if (primeiro === null || primeiro === this.ativo()) {
      liberar();
      return;
    }
    this.abrindoPorRecusa = true;
    this.ativo.set(primeiro);
    afterNextRender(liberar, { injector: this.injector });
  }

  /**
   * O formulário que a primeira recusa abre. A recusa do curso vem antes de qualquer outra, e o passo do
   * curso é do primeiro formulário; sem ela, vale a primeira recusa de campo, na ordem da API.
   */
  private formularioDaPrimeiraRecusa(): string | null {
    const { erroDaOferta, erroDaSegundaOferta } = this.escolhaDoCurso;
    if (erroDaOferta() !== null || erroDaSegundaOferta() !== null) {
      return this.leitura.formularios()[0]?.formulario.codigo ?? null;
    }
    return this.recusas().primeiro;
  }

  /**
   * Abre o formulário e, depois de ele aparecer, deixa quem chamou agir sobre a instância dele: o foco e
   * a navegação só valem num formulário à vista.
   */
  irAoFormulario(codigo: string, depois?: (instancia: Instancia) => void): void {
    const jaAberto = this.ativo() === codigo && !this.abrindoPorRecusa;
    this.ativo.set(codigo);
    if (!depois) return;
    const agir = (): void => {
      const instancia = this.instanciaDe(codigo);
      if (instancia) depois(instancia);
    };
    if (jaAberto) agir();
    else afterNextRender(agir, { injector: this.injector });
  }
}

function codigoDe(instancia: Instancia): string {
  return instancia.noProcesso()?.codigo ?? '';
}

function mesmosErrosDoServidor(
  antes: readonly ErroDoServidor[],
  depois: readonly ErroDoServidor[],
): boolean {
  return (
    antes.length === depois.length &&
    antes.every((e, i) => e.campo === depois[i].campo && e.mensagem === depois[i].mensagem)
  );
}
