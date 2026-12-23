import { Injectable, computed, inject, signal } from '@angular/core';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  type LugarDaResposta,
  type ValorJson,
  chaveDoLugar,
} from '@uniplus/shared-inscricao/formulario';

import { respostasFixasDaConta } from '../../formulario/respostas-da-conta';
import { DiaDaConvocacao } from '../dia-da-convocacao';
import { LeituraDaConvocacao } from '../leitura-da-convocacao';
import {
  type BaseDosDados,
  type DadosDoReenvio,
  type RespostaDigitada,
  type RespostasDigitadas,
  dadosDoPedido,
  haRespostaPorReenviar,
  itensComRespostaSemReenvio,
} from './dados-do-reenvio';
import type { ItemNaTela } from './pedidos-por-formulario';

/**
 * O que a pessoa responde nos dados pedidos de um formulário. Fica só na memória da página e atravessa
 * as releituras. Provida por quem mostra o formulário.
 */
@Injectable()
export class RespostasDoReenvio {
  private readonly leitura = inject(LeituraDaConvocacao);
  private readonly dia = inject(DiaDaConvocacao);
  private readonly usuario = inject(UserContextService);
  private readonly guardadas = signal<RespostasDigitadas>(new Map());
  private readonly confirmacoes = signal<Readonly<Record<string, string>>>({});
  private readonly incompletas = signal<ReadonlySet<string>>(new Set());

  private readonly digitadas = computed<RespostasDigitadas>(() => {
    const versao = this.leitura.carregada()?.eTag;
    return new Map(
      [...this.guardadas()].filter(
        ([, { recebidaNaVersao }]) => recebidaNaVersao === null || recebidaNaVersao === versao,
      ),
    );
  });
  private readonly respostasFixas = computed(() =>
    respostasFixasDaConta(
      this.usuario.user(),
      this.leitura.carregada()?.gravado.formulario ?? null,
    ),
  );
  private readonly base = computed<BaseDosDados | null>(() => {
    const carga = this.leitura.carregada();
    if (carga === null) return null;
    return {
      carga,
      envio: this.dia.envio(),
      respostasFixas: this.respostasFixas(),
      digitadas: this.digitadas(),
      confirmacoes: this.confirmacoes(),
      incompletas: this.incompletas(),
    };
  });

  /** Vazio enquanto o formulário não foi lido. */
  dadosDo(itensDoPedido: readonly ItemNaTela[]): DadosDoReenvio {
    const base = this.base();
    return base ? dadosDoPedido(itensDoPedido, base) : new Map();
  }

  /** Há resposta mudada que se perde se a pessoa sair. */
  haPorReenviar(itens: readonly ItemNaTela[]): boolean {
    const base = this.base();
    return base !== null && haRespostaPorReenviar(itens, base);
  }

  semReenvio(itens: readonly ItemNaTela[]): ReadonlySet<string> {
    const base = this.base();
    return base ? itensComRespostaSemReenvio(itens, base) : new Set();
  }

  responder(lugar: LugarDaResposta, valor: ValorJson | undefined): void {
    this.guardar(chaveDoLugar(lugar), { valor, recebidaNaVersao: null });
  }

  marcarIncompleta(lugar: LugarDaResposta, incompleta: boolean): void {
    this.incompletas.update((atuais) => {
      const outras = new Set(atuais);
      if (incompleta) outras.add(chaveDoLugar(lugar));
      else outras.delete(chaveDoLugar(lugar));
      return outras;
    });
  }

  confirmar(lugar: LugarDaResposta, texto: string): void {
    this.confirmacoes.update((atuais) => ({ ...atuais, [chaveDoLugar(lugar)]: texto }));
  }

  /** Continua na tela até a releitura, para a resposta antiga não reaparecer no lugar da que foi recebida. */
  receber(itens: readonly ItemNaTela[]): void {
    const recebidaNaVersao = this.leitura.carregada()?.eTag ?? null;
    for (const lugar of itens.flatMap(({ dadoAReenviar }) => dadoAReenviar ?? [])) {
      const guardada = this.guardadas().get(chaveDoLugar(lugar));
      if (guardada) this.guardar(chaveDoLugar(lugar), { ...guardada, recebidaNaVersao });
      this.confirmar(lugar, '');
    }
  }

  private guardar(chave: string, resposta: RespostaDigitada): void {
    this.guardadas.update((atuais) => new Map(atuais).set(chave, resposta));
  }
}
