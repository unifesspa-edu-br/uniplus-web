import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  comRecusaDePermissaoTratadaNaChamada,
  type RecusaDoComando,
  ehFalhaDoCliente,
  TITULO_SEM_RESPOSTA,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ComposicaoDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';

import { EnviosDasBancas } from './envios-das-bancas';
import { TEXTO_DA_RESPOSTA_INCERTA, mensagensDaRecusaDaComposicao } from './recusas-da-composicao';

type ResultadoDaAcao = { descartado: true } | { descartado: false; recusa: RecusaDoComando | null };

/**
 * As ações que não pedem diálogo: retirar quem ainda está em montagem (reversível, pois basta
 * incluir de novo) e encerrar uma substituição antes do prazo. O resultado vai em aviso na região
 * de leitura. Uma ação por vez; quem usa relê a composição quando a ação termina.
 */
@Injectable()
export class AcoesDaComposicao {
  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  private readonly envios = inject(EnviosDasBancas);

  readonly ocupada = signal(false);

  retirar(local: LocalDaBanca, designacaoId: string): Promise<ResultadoDaAcao> {
    return this.executar('Não foi possível retirar a pessoa', 'Pessoa retirada da composição', () =>
      this.retirarSemChave(local, designacaoId).then((recusa) => ({ descartado: false, recusa })),
    );
  }

  anteciparFim(local: LocalDaBanca, substituicaoId: string): Promise<ResultadoDaAcao> {
    return this.executar(
      'Não foi possível encerrar a substituição',
      'Substituição encerrada antes do prazo',
      () => this.anteciparComChave(local, substituicaoId),
    );
  }

  private async retirarSemChave(
    local: LocalDaBanca,
    designacaoId: string,
  ): Promise<RecusaDoComando | null> {
    const contexto = comRecusaDePermissaoTratadaNaChamada();
    const resultado = await firstValueFrom(
      this.api.retirarIntegrante(local, designacaoId, contexto),
    );
    return resultado.ok ? null : { problema: resultado.problem, incerta: false };
  }

  private async anteciparComChave(
    local: LocalDaBanca,
    substituicaoId: string,
  ): Promise<ResultadoDaAcao> {
    const banca = this.envios.daBanca(local);
    const envio = banca.antecipacao(substituicaoId);
    if (envio.enviando()) return { descartado: true };
    const aceito = await envio.enviar(null, (contexto) =>
      this.api.anteciparFimDaSubstituicao(local, substituicaoId, contexto),
    );
    if (!this.envios.contem(banca)) return { descartado: true };
    return { descartado: false, recusa: aceito ? null : envio.recusa() };
  }

  private async executar(
    titulo: string,
    sucesso: string,
    enviar: () => Promise<ResultadoDaAcao>,
  ): Promise<ResultadoDaAcao> {
    if (this.ocupada()) return { descartado: true };
    this.ocupada.set(true);
    try {
      return this.avisarResultado(titulo, sucesso, await enviar());
    } catch {
      return this.avisarFalha();
    } finally {
      this.ocupada.set(false);
    }
  }

  private avisarResultado(
    titulo: string,
    sucesso: string,
    resultado: ResultadoDaAcao,
  ): ResultadoDaAcao {
    if (!resultado.descartado) this.avisar(titulo, sucesso, resultado.recusa);
    return resultado;
  }

  private avisarFalha(): ResultadoDaAcao {
    this.notificacoes.error(TITULO_SEM_RESPOSTA, TEXTO_DA_RESPOSTA_INCERTA);
    return { descartado: false, recusa: { problema: null, incerta: true } };
  }

  private avisar(titulo: string, sucesso: string, recusa: RecusaDoComando | null): void {
    if (recusa === null) this.notificacoes.success(sucesso);
    else this.notificacoes.error(tituloDoAviso(recusa, titulo), textoDaRecusa(recusa));
  }
}

/** Sem problema da API, ou com falha do cliente, não se sabe se o pedido chegou. */
function tituloDoAviso({ problema }: RecusaDoComando, tituloDaRecusa: string): string {
  return problema === null || ehFalhaDoCliente(problema) ? TITULO_SEM_RESPOSTA : tituloDaRecusa;
}

function textoDaRecusa(recusa: RecusaDoComando): string {
  const textos = recusa.problema === null ? [] : mensagensDaRecusaDaComposicao(recusa.problema);
  return (recusa.incerta ? [...textos, TEXTO_DA_RESPOSTA_INCERTA] : textos).join(' ');
}
