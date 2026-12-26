import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';

import { SituacaoDoEnvioComponent } from '../../comum-das-bancas/situacao-do-envio.component';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import {
  PARECER_REGISTRADO,
  PARECER_REGISTRADO_SEM_AS_MUDANCAS,
  PARECER_SEM_ACESSO,
  mensagensDoParecer,
} from '../parecer/envio-do-parecer';
import { AtosDaVotacao } from './atos-da-votacao';
import { PreenchimentoDoParecerFinal } from './preenchimento-do-parecer-final';
import { PreenchimentoDoVoto } from './preenchimento-do-voto';
import { acompanhamentoDosEnvios } from './reacao-ao-envio';
import {
  ENCERRAMENTO_SEM_ACESSO,
  MENSAGENS_DO_ENCERRAMENTO,
  MENSAGENS_DO_VOTO,
  TITULO_DA_RECUSA_DO_ENCERRAMENTO,
  TITULO_DA_RECUSA_DO_PARECER,
  TITULO_DA_RECUSA_DO_VOTO,
  VOTO_REGISTRADO,
  VOTO_REGISTRADO_SEM_AS_MUDANCAS,
  VOTO_SEM_ACESSO,
  avisoDoEncerramento,
  avisoDoVoto,
} from './textos-da-votacao';

/**
 * O que se sabe de cada envio da votação, e o que a tela faz com o resultado. Dura com a página,
 * mesmo quando o formulário que enviou já saiu dela.
 */
@Component({
  selector: 'sel-envios-da-votacao',
  standalone: true,
  imports: [SituacaoDoEnvioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    <sel-situacao-do-envio
      [situacao]="atos.voto.situacao()"
      [mensagens]="mensagensDoVoto"
      (consultar)="atos.voto.consultarDeNovo()"
    />
    <sel-situacao-do-envio
      [situacao]="atos.encerramento.situacao()"
      [mensagens]="mensagensDoEncerramento"
      (consultar)="atos.encerramento.consultarDeNovo()"
    />
    <sel-situacao-do-envio
      [situacao]="atos.parecer.situacao()"
      [mensagens]="mensagensDoParecer()"
      (consultar)="atos.parecer.consultarDeNovo()"
    />
  `,
})
export class EnviosDaVotacaoComponent {
  protected readonly atos = inject(AtosDaVotacao);
  private readonly cadastro = inject(LeituraDoCadastro);
  private readonly voto = inject(PreenchimentoDoVoto);
  private readonly parecer = inject(PreenchimentoDoParecerFinal);
  private readonly acompanhar = acompanhamentoDosEnvios();
  protected readonly mensagensDoVoto = MENSAGENS_DO_VOTO;
  protected readonly mensagensDoEncerramento = MENSAGENS_DO_ENCERRAMENTO;
  /** Durante a leitura, o parecer em tela ainda pode ser o anterior: o aviso não o atribui. */
  protected readonly mensagensDoParecer = computed(() => {
    const vigente = this.cadastro.carregando() ? null : this.cadastro.cadastro()?.parecerVigente;
    return mensagensDoParecer(vigente ?? null);
  });

  constructor() {
    this.acompanharOVoto();
    this.acompanharOEncerramento();
    this.acompanharOParecer();
    inject(DestroyRef).onDestroy(() => this.atos.descartar());
  }

  private acompanharOVoto(): void {
    this.acompanhar({
      envio: this.atos.voto,
      tituloDaRecusa: TITULO_DA_RECUSA_DO_VOTO,
      gravado: VOTO_REGISTRADO,
      semAcesso: VOTO_SEM_ACESSO,
      aoAceitar: () => {
        this.voto.descartar();
        return avisoDoVoto(this.atos.voto.resposta());
      },
      aoConfirmar: () => this.confirmarOVoto(),
    });
  }

  private confirmarOVoto(): string {
    return this.voto.confirmarPelaConsulta() ? VOTO_REGISTRADO_SEM_AS_MUDANCAS : VOTO_REGISTRADO;
  }

  private acompanharOEncerramento(): void {
    const encerrada = avisoDoEncerramento(null);
    this.acompanhar({
      envio: this.atos.encerramento,
      tituloDaRecusa: TITULO_DA_RECUSA_DO_ENCERRAMENTO,
      gravado: encerrada,
      semAcesso: ENCERRAMENTO_SEM_ACESSO,
      aoAceitar: () => avisoDoEncerramento(this.atos.encerramento.resposta()),
      aoConfirmar: () => encerrada,
    });
  }

  private acompanharOParecer(): void {
    this.acompanhar({
      envio: this.atos.parecer,
      tituloDaRecusa: TITULO_DA_RECUSA_DO_PARECER,
      gravado: PARECER_REGISTRADO,
      semAcesso: PARECER_SEM_ACESSO,
      aoAceitar: () => {
        this.parecer.descartar();
        return 'Parecer registrado.';
      },
      aoConfirmar: () => this.confirmarOParecer(),
    });
  }

  private confirmarOParecer(): string {
    return this.parecer.confirmarPelaConsulta()
      ? PARECER_REGISTRADO_SEM_AS_MUDANCAS
      : PARECER_REGISTRADO;
  }
}
