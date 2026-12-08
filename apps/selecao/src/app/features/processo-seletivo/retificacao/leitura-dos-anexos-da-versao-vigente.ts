import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { isApiOk, ProblemI18nService, type ProblemDetails } from '@uniplus/shared-core/http';
import { PublicacaoDoProcessoApi } from '@uniplus/shared-data/selecao';
import { AnexosDoEdital } from '../wizard/shared/anexos-do-edital/envio-do-anexo.service';
import {
  comoAnexoPublicado,
  type AnexoEmConsulta,
} from '../wizard/shared/anexos-do-edital/leitura-dos-anexos-publicados';

@Injectable()
export class LeituraDosAnexosDaVersaoVigente {
  private readonly publicacao = inject(PublicacaoDoProcessoApi);
  private readonly servico = inject(AnexosDoEdital);
  private readonly mensagens = inject(ProblemI18nService);
  readonly processoId = signal<string | null>(null);
  private geracao = 0;
  readonly anexosLidos = signal<readonly AnexoEmConsulta[]>([]);
  readonly problemaDaLeitura = signal<ProblemDetails | null>(null);
  readonly mensagemDaLeitura = signal<string | null>(null);
  readonly leitura = signal<'inicial' | 'lendo' | 'falha' | 'lida'>('inicial');

  async lerAnexosDaVersaoVigente(processoSeletivoId: string): Promise<void> {
    if (this.processoId() === processoSeletivoId && this.leitura() === 'lida') return;
    await this.relerAnexosDaVersaoVigente(processoSeletivoId);
  }

  async relerAnexosDaVersaoVigente(processoSeletivoId: string): Promise<boolean> {
    const geracao = ++this.geracao;
    this.processoId.set(processoSeletivoId);
    this.leitura.set('lendo');
    this.problemaDaLeitura.set(null);
    this.mensagemDaLeitura.set(null);
    try {
      return await this.consultarAnexos(processoSeletivoId, geracao);
    } catch (erro: unknown) {
      if (geracao === this.geracao) this.falhar(this.mensagens.mensagemDaFalha(erro));
      return false;
    }
  }

  private async consultarAnexos(processoId: string, geracao: number): Promise<boolean> {
    const snapshot = await firstValueFrom(this.publicacao.obterSnapshotVigente(processoId));
    if (geracao !== this.geracao) return false;
    if (!isApiOk(snapshot)) {
      this.falharComProblema(snapshot.problem);
      return false;
    }
    return this.consultarAtos(processoId, geracao, snapshot.data.atoId);
  }

  private async consultarAtos(
    processoId: string,
    geracao: number,
    atoId: string,
  ): Promise<boolean> {
    const atos = await this.servico.listarAtos(processoId);
    if (geracao !== this.geracao) return false;
    if (!isApiOk(atos)) {
      this.falharComProblema(atos.problem);
      return false;
    }
    const ato = atos.data.find((item) => item.id === atoId);
    if (!ato) return this.falharAtoAusente();
    return this.substituirAnexos(ato.anexos.map(comoAnexoPublicado));
  }

  private falharAtoAusente(): false {
    this.falhar('O ato da versão vigente não está na lista de atos.');
    return false;
  }

  private substituirAnexos(anexos: readonly AnexoEmConsulta[]): boolean {
    this.anexosLidos.set(anexos);
    this.leitura.set('lida');
    return true;
  }

  private falharComProblema(problema: ProblemDetails): void {
    this.problemaDaLeitura.set(problema);
    this.falhar(this.mensagens.resolve(problema).title);
  }

  private falhar(mensagem: string): void {
    this.mensagemDaLeitura.set(mensagem);
    this.leitura.set('falha');
  }
}
