import { computed, effect, inject, signal, untracked, type Signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { PedidoIncerto, recusasDoProblema, type RecusaDoProblema } from '@uniplus/shared-core/http';
import { separarRecusasDosAnexos } from '@uniplus/shared-data/envio-de-documentos';
import {
  ChamadasApi,
  type ChamadaPublicadaDto,
  type FaseDeChamadas,
  type AtoDaChamadaDoPedido,
  type PedidoDeChamada,
  type PropostaDaChamadaDto,
} from '@uniplus/shared-data/ingresso';
import { erroDoCampo, recusaVista } from '@uniplus/shared-ui/components';
import { formatarDataBr, instanteDoCampo } from '@uniplus/shared-utils';
import { tap } from 'rxjs';

import { criarAtoDaChamada, type AtoDaChamada, type CampoDoAto } from './ato-da-chamada';
import { TEXTOS_DA_CHAMADA } from './recusas-da-chamada';

/** `formulario_sem_prazo` vale para o início ou para o fim: a mensagem fica no aviso, sem marcar um. */
const CAMPO_DO_CODIGO = { periodo_invalido: 'fim' };

const TEXTOS_DA_PUBLICACAO = {
  ...TEXTOS_DA_CHAMADA,
  textos: { nao_encontrada: 'Não encontramos esta fase, ou sua conta não pode publicar.' },
};

/** O que a pessoa confirma: o pedido e a quantidade conferida com ele. */
export interface PedidoConfirmado {
  readonly fase: FaseDeChamadas;
  readonly corpo: PedidoDeChamada;
  readonly total: number;
  /** O nome do arquivo do documento principal e a quantidade de anexos, para conferir. */
  readonly documento: string;
  readonly anexos: number;
}

function identificacaoDoPedido({ corpo }: PedidoConfirmado): string {
  return `${corpo.numero}ª chamada, com envio até ${formatarDataBr(corpo.fimDoEnvio, 'datetime')}`;
}

const obrigatorio = () =>
  new FormControl('', { nonNullable: true, validators: Validators.required });

/**
 * O período de envio e o pedido de publicação. Vive na página, para um envio sem resposta ser repetido
 * com a mesma chave depois de fechada a confirmação.
 */
export class PublicacaoDaChamada {
  readonly formulario = new FormGroup({ inicio: obrigatorio(), fim: obrigatorio() });
  private readonly pedidoAtual = signal(new PedidoIncerto<PedidoConfirmado>(identificacaoDoPedido));
  get pedido(): PedidoIncerto<PedidoConfirmado> {
    return this.pedidoAtual();
  }
  /** O pedido em confirmação; nulo com a confirmação fechada. */
  readonly aConfirmar = signal<PedidoConfirmado | null>(null);
  readonly recusasDosAnexos = signal<ReadonlyMap<string, readonly RecusaDoProblema[]>>(new Map());
  readonly recusa = computed(() =>
    recusaVista(this.pedido.envio.recusa(), CAMPO_DO_CODIGO, TEXTOS_DA_PUBLICACAO),
  );
  private readonly tentou = signal(false);

  constructor(
    private readonly api: ChamadasApi,
    readonly ato: AtoDaChamada,
  ) {}

  erroDoCampo(campo: 'inicio' | 'fim'): string {
    const falta = this.tentou() && this.formulario.controls[campo].invalid;
    const aviso = falta ? 'Informe a data e a hora.' : '';
    return erroDoCampo(this.recusa(), campo, aviso);
  }

  /** A recusa da API ao campo do ato vence o aviso de preenchimento. */
  erroDoAto(campo: CampoDoAto): string {
    const causas = this.pedido.envio.recusa()?.problema?.errors ?? [];
    const daApi = causas.find(({ field }) => field === `ato.${campo}`)?.message;
    return daApi ?? this.ato.erroDoCampo(campo);
  }

  /** Abre a confirmação; com um envio sem resposta, a confirmação é a daquele pedido. */
  conferir(proposta: PropostaDaChamadaDto, fase: FaseDeChamadas): void {
    this.pedido.reabrir(
      (retido) => this.aConfirmar.set(retido),
      () => this.aConfirmar.set(this.pedidoDoFormulario(proposta, fase)),
    );
  }

  /** Indefinida quando a pessoa já mudou de fase. */
  async publicar(): Promise<ChamadaPublicadaDto | null | undefined> {
    const confirmado = this.aConfirmar();
    if (confirmado === null || this.pedido.envio.enviando()) return null;
    const pedido = this.pedido;
    // O que está na tela é o que foi enviado: nada muda até a resposta.
    this.travar();
    const publicada = await this.enviarPedido(pedido, confirmado);
    if (pedido !== this.pedido) return undefined;
    this.guardarRecusasDosAnexos(confirmado);
    this.concluir();
    return publicada;
  }

  private guardarRecusasDosAnexos(confirmado: PedidoConfirmado): void {
    const problema = this.pedido.envio.recusa()?.problema;
    const causas = problema ? recusasDoProblema(problema).deCampo : [];
    const nomes = causas.filter((item) => /^ato\.anexos\[\d+\]\.nome$/.test(item.campo));
    const recusas = nomes.map((item) => ({ ...item, campo: item.campo.slice(4) }));
    const anexos = (confirmado.corpo.ato.anexos ?? []).map((item) => ({
      documentoAPublicarId: item.documentoId,
    }));
    this.recusasDosAnexos.set(separarRecusasDosAnexos(recusas, anexos).porDocumento);
  }

  esquecerRecusaDoAnexo(id: string): void {
    this.recusasDosAnexos.update((anteriores) => {
      const restantes = new Map(anteriores);
      restantes.delete(id);
      return restantes;
    });
  }

  private async enviarPedido(
    pedido: PedidoIncerto<PedidoConfirmado>,
    confirmado: PedidoConfirmado,
  ): Promise<ChamadaPublicadaDto | null> {
    const { corpo, fase } = confirmado;
    let publicada: ChamadaPublicadaDto | null = null;
    await pedido.enviar(confirmado, corpo, (contexto) =>
      this.api
        .publicar(fase, corpo, contexto)
        .pipe(tap((resposta) => (publicada = resposta.ok ? resposta.data : null))),
    );
    return publicada;
  }

  /** Com o resultado incerto, a confirmação fica aberta e o período não muda. */
  private concluir(): void {
    if (this.pedido.envio.incerta()) return;
    this.aConfirmar.set(null);
    this.formulario.enable();
    this.ato.formulario.enable();
    this.ato.travado.set(false);
  }

  private travar(): void {
    this.formulario.disable();
    this.ato.formulario.disable();
    this.ato.travado.set(true);
  }

  limpar(): void {
    this.recusasDosAnexos.set(new Map());
    this.pedido.descartar();
    this.pedidoAtual.set(new PedidoIncerto<PedidoConfirmado>(identificacaoDoPedido));
    this.aConfirmar.set(null);
    this.formulario.enable();
    this.formulario.reset();
    this.ato.formulario.enable();
    this.ato.travado.set(false);
    this.ato.limpar();
    this.tentou.set(false);
  }

  private pedidoDoFormulario(
    proposta: PropostaDaChamadaDto,
    fase: FaseDeChamadas,
  ): PedidoConfirmado | null {
    this.tentou.set(true);
    // O ato é conferido mesmo com o período em falta, para todos os avisos saírem de uma vez.
    const ato = this.ato.conferir();
    const periodo = this.periodo();
    return periodo && ato ? this.montar(proposta, { ...periodo, ato }, fase) : null;
  }

  private periodo() {
    const { inicio, fim } = this.formulario.getRawValue();
    const inicioDoEnvio = instanteDoCampo(inicio);
    const fimDoEnvio = instanteDoCampo(fim);
    return inicioDoEnvio === null || fimDoEnvio === null ? null : { inicioDoEnvio, fimDoEnvio };
  }

  private montar(
    { numero, resumoDaProposta, totalDeConvocados: total }: PropostaDaChamadaDto,
    dados: { inicioDoEnvio: string; fimDoEnvio: string; ato: AtoDaChamadaDoPedido },
    fase: FaseDeChamadas,
  ): PedidoConfirmado {
    const [principal] = this.ato.arquivos.principal.selados();
    const anexos = this.ato.arquivos.anexos.selados().length;
    const corpo = { numero, resumoDaProposta, ...dados };
    return { corpo, fase, total, documento: principal.nomeArquivo, anexos };
  }
}

/** Chamar em contexto de injeção. */
export function criarPublicacao(
  fase: Signal<FaseDeChamadas | undefined>,
  chave: Signal<string>,
): PublicacaoDaChamada {
  const publicacao = new PublicacaoDaChamada(inject(ChamadasApi), criarAtoDaChamada(fase));
  let anterior: string | null = null;
  effect(() => {
    const atual = chave();
    if (anterior !== null && atual !== anterior) untracked(() => publicacao.limpar());
    anterior = atual;
  });
  return publicacao;
}
