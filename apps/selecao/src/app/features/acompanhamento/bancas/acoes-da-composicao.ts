import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { comRecusaDePermissaoTratadaNaChamada } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ComposicaoDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';

import { EnvioDoComando, type RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';
import { TEXTO_DA_RESPOSTA_INCERTA, mensagensDaRecusaDaComposicao } from './recusas-da-composicao';

/**
 * As ações que não pedem diálogo: retirar quem ainda está em montagem (reversível, pois basta
 * incluir de novo) e encerrar uma substituição antes do prazo. O resultado vai em aviso na região
 * de leitura. Uma ação por vez; quem usa relê a composição quando a ação termina.
 */
@Injectable()
export class AcoesDaComposicao {
  private readonly api = inject(ComposicaoDasBancasApi);
  private readonly notificacoes = inject(NotificationService);
  /** Uma chave por substituição: repetir o pedido incerto não encerra duas vezes. */
  private readonly antecipacoes = new Map<string, EnvioDoComando>();

  readonly ocupada = signal(false);

  retirar(local: LocalDaBanca, designacaoId: string): Promise<void> {
    return this.executar('Não foi possível retirar a pessoa', 'Pessoa retirada da composição', () =>
      this.retirarSemChave(local, designacaoId),
    );
  }

  anteciparFim(local: LocalDaBanca, substituicaoId: string): Promise<void> {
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
  ): Promise<RecusaDoComando | null> {
    const envio = this.antecipacoes.get(substituicaoId) ?? new EnvioDoComando();
    this.antecipacoes.set(substituicaoId, envio);
    const aceito = await envio.enviar(null, (contexto) =>
      this.api.anteciparFimDaSubstituicao(local, substituicaoId, contexto),
    );
    if (aceito) this.antecipacoes.delete(substituicaoId);
    return aceito ? null : envio.recusa();
  }

  private async executar(
    titulo: string,
    sucesso: string,
    enviar: () => Promise<RecusaDoComando | null>,
  ): Promise<void> {
    if (this.ocupada()) return;
    this.ocupada.set(true);
    try {
      this.avisar(titulo, sucesso, await enviar());
    } catch {
      this.notificacoes.error(titulo, TEXTO_DA_RESPOSTA_INCERTA);
    } finally {
      this.ocupada.set(false);
    }
  }

  private avisar(titulo: string, sucesso: string, recusa: RecusaDoComando | null): void {
    if (recusa === null) this.notificacoes.success(sucesso);
    else this.notificacoes.error(titulo, textoDaRecusa(recusa));
  }
}

function textoDaRecusa(recusa: RecusaDoComando): string {
  const textos = recusa.problema === null ? [] : mensagensDaRecusaDaComposicao(recusa.problema);
  return (recusa.incerta ? [...textos, TEXTO_DA_RESPOSTA_INCERTA] : textos).join(' ');
}
