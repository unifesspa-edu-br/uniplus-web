import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import type { AvaliacaoNaTela, PassoPrefixado } from '@uniplus/shared-inscricao/formulario';

import { escolhaInicialDeOfertas } from '../oferta-da-inscricao';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import type { OfertasEscolhidas } from './corpo-da-inscricao';
import { LeituraDaInscricao } from './leitura-da-inscricao';
import {
  alternativasDaListaDeEspera,
  cursoDaListaDeEspera,
  resumoDaListaDeEspera,
} from './lista-de-espera';
import {
  RECUSAS_DA_SEGUNDA_QUE_VEM_DA_PRIMEIRA,
  type RecusaDaSegundaOpcao,
  juntarTextos,
} from './recusas-da-inscricao';

/** A chave do passo em que o candidato escolhe o curso, quando o processo oferece mais de um. */
export const PASSO_DO_CURSO = 'curso';

/** O aviso antes do envio, que a tela dá sem esperar a API, quando falta escolher o curso. */
const CURSO_OBRIGATORIO = 'Escolha a oferta de curso para enviar a inscrição.';

/** Quais opções recusadas a tela levou ao campo, e o texto das que ficaram sem campo para apontar. */
export interface RecusasMostradas {
  /** A recusa que não tem campo na tela: sai como recusa geral. */
  readonly textoGeral: string | null;
  /** Quantas recusas de oferta a tela mostrou. */
  readonly mostradas: number;
}

interface DadosDoPasso {
  readonly primeira: string | null;
  readonly segunda: string | null;
  readonly comSegundaOpcao: boolean;
  readonly comErro: boolean;
  readonly listaRespondida: boolean;
  readonly resumoDaLista: string | null;
}

function resumoDoPasso({
  primeira,
  segunda,
  comSegundaOpcao,
}: DadosDoPasso): NonNullable<PassoPrefixado['resumo']> {
  return comSegundaOpcao
    ? [
        { rotulo: '1ª opção', valor: primeira ?? 'Ainda não escolhida' },
        { rotulo: '2ª opção', valor: segunda ?? 'Não declarada' },
      ]
    : [{ rotulo: 'Curso', valor: primeira ?? 'Ainda não escolhido' }];
}

function linhaDaLista(valor: string | null): NonNullable<PassoPrefixado['resumo']> {
  return valor === null ? [] : [{ rotulo: 'Lista de espera', valor }];
}

function passoDoCurso(dados: DadosDoPasso): PassoPrefixado {
  return {
    chave: PASSO_DO_CURSO,
    titulo: 'Curso',
    descricao: dados.comSegundaOpcao
      ? 'Escolha o curso da 1ª opção e, se quiser, o da 2ª opção neste processo seletivo.'
      : 'Escolha o curso em que você quer se inscrever neste processo seletivo.',
    concluido: dados.primeira !== null && dados.listaRespondida,
    comErro: dados.comErro,
    resumo: [...resumoDoPasso(dados), ...linhaDaLista(dados.resumoDaLista)],
  };
}

interface LugarDasRecusas {
  /** A recusa que não tem campo na tela: sai como recusa geral. */
  readonly textoGeral: string | null;
  readonly mostradas: number;
  /** As mensagens ficam junto dos campos de curso. */
  readonly noCampo: boolean;
  /** A 2ª opção tem campo para a mensagem dela. */
  readonly segundaNoCampo: boolean;
}

/**
 * Onde cada recusa de oferta aparece. Sem o passo Curso na tela, as das duas opções vão juntas como
 * recusa geral. Com ele, cada uma no campo da sua opção; a da 2ª num processo que não a oferece não
 * tem campo, e o texto dela vai como recusa geral.
 */
function lugarDasRecusas(
  semPasso: boolean,
  comSegundaOpcao: boolean,
  [daPrimeira, daSegunda]: readonly [string | null, string | null],
): LugarDasRecusas {
  const semCampoDaSegunda = !semPasso && !comSegundaOpcao;
  const semCampo = semPasso ? [daPrimeira, daSegunda] : semCampoDaSegunda ? [daSegunda] : [];
  return {
    textoGeral: juntarTextos(semCampo),
    mostradas: Number(daPrimeira !== null) + Number(daSegunda !== null),
    noCampo: !(semPasso || (daPrimeira === null && semCampoDaSegunda)),
    segundaNoCampo: !semCampoDaSegunda,
  };
}

/**
 * O curso de cada opção que o candidato escolhe na tela: parte da escolha gravada ao carregar, e só
 * ele a muda, nem a releitura do ETag. Dona do erro de cada campo e do aviso de que a 2ª opção foi
 * limpa. Provida pela página.
 */
@Injectable()
export class EscolhaDoCurso {
  private readonly leitura = inject(LeituraDaInscricao);
  private readonly anuncio = inject(AnuncioDaInscricao);

  /** As ofertas da versão em que está a inscrição, não as do certame ao vivo. */
  readonly ofertas = computed(() => this.leitura.carregada()?.ofertas ?? []);
  private readonly numeroDeOpcoes = computed(() => this.leitura.carregada()?.numeroDeOpcoes ?? 1);
  private readonly inicial = computed(() => {
    const carregada = this.leitura.carregada();
    return carregada
      ? escolhaInicialDeOfertas(
          {
            ...carregada.inscricao.escolhasDeCurso,
            ...this.leitura.resultadoDasEdicoes()?.ofertas,
          },
          carregada.ofertas,
          carregada.numeroDeOpcoes,
        )
      : { oferta: null, segunda: null };
  });

  readonly indicaListaDeEspera = computed(
    () => this.leitura.carregada()?.inscricao.escolhasDeCurso.indicaCursoDaListaDeEspera ?? false,
  );
  readonly respostaDaLista = linkedSignal<string | null>(() =>
    this.leitura.resultadoDasEdicoes()
      ? (this.leitura.resultadoDasEdicoes()?.respostaDaLista ?? null)
      : (this.leitura.carregada()?.inscricao.escolhasDeCurso.ofertaCursoListaDeEsperaId ?? null),
  );
  readonly erroDaLista = linkedSignal<string | null>(() => this.zeradoNaCarga());
  readonly faltaLista = computed(
    () => this.indicaListaDeEspera() && this.respostaDaLista() === null,
  );
  readonly avisoDaLista = linkedSignal<string | null>(() => this.zeradoNaCarga());
  readonly cursoDaLista = computed(() => cursoDaListaDeEspera(this.respostaDaLista()));
  readonly alternativasDaLista = computed(() =>
    alternativasDaListaDeEspera(this.ofertaEscolhidaValida(), this.segundaOfertaValida()),
  );

  readonly ofertaEscolhida = linkedSignal<string | null>(() => this.inicial().oferta);
  readonly segundaOfertaEscolhida = linkedSignal<string | null>(() => this.inicial().segunda);
  readonly erroDaOferta = linkedSignal<string | null>(() => this.zeradoNaCarga());
  readonly erroDaSegundaOferta = linkedSignal<string | null>(() => this.zeradoNaCarga());
  /** Por que a 2ª opção foi limpa, até o candidato escolher de novo. */
  readonly avisoDaSegundaLimpa = linkedSignal<string | null>(() => this.zeradoNaCarga());
  private codigoDaRecusaDaSegunda: string | null = null;
  /**
   * Pede o foco no campo recusado. `primeira` diz se a 1ª opção é a recusada. O valor é novo a cada
   * pedido, para repetir o foco na mesma recusa.
   */
  readonly pedidoDeFoco = linkedSignal<{ readonly primeira: boolean } | null>(() =>
    this.zeradoNaCarga(),
  );

  /** A oferta escolhida, se ainda é uma das do processo: um id gravado que saiu da lista não vale. */
  readonly ofertaEscolhidaValida = computed(
    () => this.ofertas().find((o) => o.id === this.ofertaEscolhida()) ?? null,
  );
  /** O processo admite 2 opções e há de onde escolher a 2ª. */
  readonly comSegundaOpcao = computed(
    () => this.numeroDeOpcoes() === 2 && this.ofertas().length > 1,
  );
  /** A 2ª opção escolhida, se ainda vale: há 2 opções, a 1ª está escolhida e a 2ª é outra oferta. */
  private readonly segundaOfertaValida = computed(() => {
    const primeira = this.ofertaEscolhidaValida();
    if (!this.comSegundaOpcao() || primeira === null) return null;
    return (
      this.ofertas().find((o) => o.id === this.segundaOfertaEscolhida() && o.id !== primeira.id) ??
      null
    );
  });
  /** As ofertas da 2ª opção: todas, menos a escolhida na 1ª. */
  readonly ofertasDaSegunda = computed(() =>
    this.ofertas().filter((o) => o.id !== this.ofertaEscolhidaValida()?.id),
  );
  /** As ofertas escolhidas, como a API as recebe. */
  readonly escolhidas = computed<OfertasEscolhidas>(() => ({
    ofertaCursoId: this.ofertaEscolhidaValida()?.id ?? null,
    ofertaCursoSegundaOpcaoId: this.segundaOfertaValida()?.id ?? null,
  }));
  /** O processo com mais de uma oferta pede o curso antes de seguir. */
  readonly semCurso = computed(
    () => this.ofertas().length > 1 && this.ofertaEscolhidaValida() === null,
  );

  /** Os nomes dos cursos escolhidos, para as modalidades de cada opção terem título. */
  private readonly opcoesDeCurso = computed(() => ({
    primeira: this.ofertaEscolhidaValida()?.nome ?? null,
    segunda: this.segundaOfertaValida()?.nome ?? null,
  }));

  /** A avaliação da tela, com o curso de cada opção quando o processo admite 2. */
  comOpcoesDeCurso(avaliacao: AvaliacaoNaTela | null): AvaliacaoNaTela | null {
    return avaliacao && this.comSegundaOpcao()
      ? { ...avaliacao, opcoesDeCurso: this.opcoesDeCurso() }
      : avaliacao;
  }

  /**
   * O curso é o primeiro passo quando há mais de uma oferta; com uma só, ela é escolhida sozinha e
   * aparece no cabeçalho. Com 2 opções, o passo escolhe a 1ª e a 2ª (opcional).
   */
  private readonly resumoDaLista = computed(() =>
    resumoDaListaDeEspera(this.indicaListaDeEspera(), this.respostaDaLista(), this.ofertas()),
  );
  readonly temRecusa = computed(
    () => !!(this.erroDaOferta() || this.erroDaSegundaOferta() || this.erroDaLista()),
  );
  readonly passosPrefixados = computed<readonly PassoPrefixado[]>(() =>
    this.ofertas().length <= 1 && !this.indicaListaDeEspera()
      ? []
      : [
          passoDoCurso({
            primeira: this.ofertaEscolhidaValida()?.nome ?? null,
            segunda: this.segundaOfertaValida()?.nome ?? null,
            comSegundaOpcao: this.comSegundaOpcao(),
            listaRespondida: !this.faltaLista(),
            resumoDaLista: this.resumoDaLista(),
            comErro: this.erroDaOferta() !== null || this.erroDaSegundaOferta() !== null,
          }),
        ],
  );

  escolherOferta(valor: string | null): void {
    const avisoLista = valor !== this.ofertaEscolhida() ? this.limparListaDeEspera() : null;
    this.ofertaEscolhida.set(valor);
    this.erroDaOferta.set(null);
    const recusaDaSegunda = this.codigoDaRecusaDaSegunda;
    if (recusaDaSegunda === null || RECUSAS_DA_SEGUNDA_QUE_VEM_DA_PRIMEIRA.has(recusaDaSegunda)) {
      this.erroDaSegundaOferta.set(null);
    }
    const avisoSegunda = this.limparASegundaQueNaoValeMais(valor);
    const aviso = [avisoLista, avisoSegunda].filter(Boolean).join(' ');
    if (aviso) this.anuncio.repetir(aviso);
  }

  escolherSegundaOferta(valor: string | null): void {
    const aviso = valor !== this.segundaOfertaEscolhida() ? this.limparListaDeEspera() : null;
    if (aviso) this.anuncio.repetir(aviso);
    this.segundaOfertaEscolhida.set(valor);
    this.erroDaSegundaOferta.set(null);
    this.avisoDaSegundaLimpa.set(null);
  }

  escolherListaDeEspera(valor: string): void {
    this.respostaDaLista.set(valor);
    this.erroDaLista.set(null);
    this.avisoDaLista.set(null);
  }

  private limparListaDeEspera(): string | null {
    if (this.cursoDaLista() === null) return null;
    const aviso = 'A indicação da lista de espera foi limpa. Escolha novamente.';
    this.respostaDaLista.set(null);
    this.avisoDaLista.set(aviso);
    return aviso;
  }

  separarRecusasDaLista(recusas: readonly { campo: string; mensagem: string }[]) {
    if (!this.indicaListaDeEspera()) return recusas;
    const daLista = recusas.filter((recusa) => recusa.campo === 'ofertaCursoListaDeEsperaId');
    if (daLista.length) {
      this.erroDaLista.set(daLista.map((recusa) => recusa.mensagem).join(' '));
      this.pedidoDeFoco.set({ primeira: false });
    }
    return recusas.filter((recusa) => recusa.campo !== 'ofertaCursoListaDeEsperaId');
  }

  recusarListaAusente(): void {
    this.erroDaLista.set('Falta responder à pergunta da lista de espera.');
    this.pedidoDeFoco.set({ primeira: false });
  }

  /** Apaga as recusas de oferta que a gravação anterior deixou. */
  limparRecusas(): void {
    this.erroDaOferta.set(null);
    this.erroDaSegundaOferta.set(null);
    this.erroDaLista.set(null);
  }

  /** O curso é obrigatório: mostra a recusa no passo Curso, com o foco no campo. */
  recusarCursoAusente(): void {
    this.mostrarRecusas(CURSO_OBRIGATORIO, null);
  }

  /**
   * Sem o passo Curso na tela, a recusa da oferta só pode aparecer como recusa geral. Com ele, cada
   * mensagem fica junto do campo da opção, e o foco vai para o primeiro campo recusado.
   * O código da recusa da 2ª opção decide quando ela se desfaz.
   */
  mostrarRecusas(
    daPrimeira: string | null,
    recusaDaSegunda: RecusaDaSegundaOpcao | null,
  ): RecusasMostradas {
    this.codigoDaRecusaDaSegunda = recusaDaSegunda?.codigo ?? null;
    const daSegunda = recusaDaSegunda?.mensagem ?? null;
    const lugar = lugarDasRecusas(this.ofertas().length <= 1, this.comSegundaOpcao(), [
      daPrimeira,
      daSegunda,
    ]);
    if (lugar.noCampo) this.mostrarNosCampos(lugar, daPrimeira, daSegunda);
    return { textoGeral: lugar.textoGeral, mostradas: lugar.mostradas };
  }

  private mostrarNosCampos(
    lugar: LugarDasRecusas,
    daPrimeira: string | null,
    daSegunda: string | null,
  ): void {
    this.erroDaOferta.set(daPrimeira);
    this.erroDaSegundaOferta.set(lugar.segundaNoCampo ? daSegunda : null);
    this.pedidoDeFoco.set({ primeira: daPrimeira !== null });
  }

  /**
   * A 2ª opção não existe sem a 1ª nem é a mesma oferta dela: trocar a 1ª para o curso da 2ª, ou
   * retirá-la, limpa a 2ª, e o aviso diz isso ao candidato, que não a perde sem ver.
   */
  private limparASegundaQueNaoValeMais(primeira: string | null): string | null {
    const segunda = this.segundaOfertaEscolhida();
    if (segunda === null || (primeira !== null && primeira !== segunda)) return null;
    const aviso =
      primeira === null
        ? 'A 2ª opção foi limpa porque a 1ª opção foi retirada.'
        : 'A 2ª opção foi limpa porque é o mesmo curso da nova 1ª opção. Escolha outro, se quiser.';
    this.segundaOfertaEscolhida.set(null);
    this.erroDaSegundaOferta.set(null);
    this.avisoDaSegundaLimpa.set(aviso);
    return aviso;
  }

  /** Cada carga da inscrição recomeça sem recusa, aviso nem pedido de foco. */
  private zeradoNaCarga(): null {
    this.leitura.carregada();
    return null;
  }
}
