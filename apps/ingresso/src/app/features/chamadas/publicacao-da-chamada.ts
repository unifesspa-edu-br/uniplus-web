import { computed, inject, signal, type Signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { PedidoIncerto } from '@uniplus/shared-core/http';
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
  readonly pedido = new PedidoIncerto<PedidoConfirmado>(identificacaoDoPedido);
  /** O pedido em confirmação; nulo com a confirmação fechada. */
  readonly aConfirmar = signal<PedidoConfirmado | null>(null);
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
  conferir(proposta: PropostaDaChamadaDto): void {
    this.pedido.reabrir(
      (retido) => this.aConfirmar.set(retido),
      () => this.aConfirmar.set(this.pedidoDoFormulario(proposta)),
    );
  }

  /** A chamada gravada, ou nulo quando a API não a confirmou. */
  async publicar(fase: FaseDeChamadas): Promise<ChamadaPublicadaDto | null> {
    const confirmado = this.aConfirmar();
    if (confirmado === null || this.pedido.envio.enviando()) return null;
    const { corpo } = confirmado;
    let publicada: ChamadaPublicadaDto | null = null;
    // O que está na tela é o que foi enviado: nada muda até a resposta.
    this.travar();
    await this.pedido.enviar(confirmado, corpo, (contexto) =>
      this.api
        .publicar(fase, corpo, contexto)
        .pipe(tap((resposta) => (publicada = resposta.ok ? resposta.data : null))),
    );
    this.concluir();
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

  private pedidoDoFormulario(proposta: PropostaDaChamadaDto): PedidoConfirmado | null {
    this.tentou.set(true);
    // O ato é conferido mesmo com o período em falta, para todos os avisos saírem de uma vez.
    const ato = this.ato.conferir();
    const periodo = this.periodo();
    return periodo && ato ? this.montar(proposta, { ...periodo, ato }) : null;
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
  ): PedidoConfirmado {
    const [principal] = this.ato.arquivos.principal.selados();
    const anexos = this.ato.arquivos.anexos.selados().length;
    const corpo = { numero, resumoDaProposta, ...dados };
    return { corpo, total, documento: principal.nomeArquivo, anexos };
  }
}

/** Chamar em contexto de injeção. */
export function criarPublicacao(fase: Signal<FaseDeChamadas | undefined>): PublicacaoDaChamada {
  return new PublicacaoDaChamada(inject(ChamadasApi), criarAtoDaChamada(fase));
}
