import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  RegiaoDeAvisoComponent,
} from '@uniplus/shared-ui/components';
import type { ReciboDaInscricaoDto } from '@uniplus/shared-data/selecao';
import type { EnvioConfirmado } from '../envio-confirmado';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  AcaoDaCorrecaoDirective,
  ComprovanteDoEnvioComponent,
  type FonteDoComprovante,
  type RecusasDoComprovante,
} from '@uniplus/shared-inscricao/comprovante';
import { cpfRevelavel } from '@uniplus/shared-utils';

import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { COMPROVANTE_NAO_ENCONTRADO, recusaDoComprovante } from './recusas-do-comprovante';

const RECUSAS: RecusasDoComprovante = {
  naoEncontrado: COMPROVANTE_NAO_ENCONTRADO,
  explicar: recusaDoComprovante,
};

/**
 * A página do comprovante de um envio da inscrição, para o candidato: entrega ao componente
 * compartilhado a leitura, os textos e as recusas do portal, e projeta a volta às inscrições e a
 * correção dos dados.
 */
@Component({
  selector: 'ptl-comprovante-da-inscricao-page',
  standalone: true,
  imports: [
    AcaoDaCorrecaoDirective,
    ComprovanteDoEnvioComponent,
    RouterLink,
    AlertComponent,
    RegiaoDeAvisoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comprovante-da-inscricao.page.html',
})
export class ComprovanteDaInscricaoPage {
  private readonly servico = inject(MinhasInscricoesService);
  private readonly usuario = inject(UserContextService);
  private readonly injector = inject(Injector);
  private readonly info = inject(Router).currentNavigation()?.extras.info as
    | EnvioConfirmado
    | undefined;
  private primeiraLeitura = true;
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();

  readonly inscricaoId = input.required<string>();
  /** A ordem da submissão, a contar de 1. */
  readonly numero = input.required<string>();

  protected readonly envio = linkedSignal<string, ReciboDaInscricaoDto | null>({
    source: () => `${this.inscricaoId()}/${this.numero()}`,
    computation: (_endereco, anterior) => (anterior ? null : (this.info?.envioConfirmado ?? null)),
  });
  protected readonly tituloDaConfirmacao = 'Inscrição realizada com sucesso!';
  protected readonly textoDaConfirmacao = computed(() => {
    const recibo = this.envio();
    return recibo
      ? `Sua inscrição recebeu o número ${recibo.numeroInscricao}. Você pode corrigi-la até o fim do período de inscrição.`
      : '';
  });
  protected readonly recusas = RECUSAS;
  protected readonly fonte = computed<FonteDoComprovante>(() => {
    const inscricaoId = this.inscricaoId();
    return (numero) =>
      this.servico.comprovante(inscricaoId, numero).pipe(
        tap({
          complete: () => this.anunciarConfirmacao(),
          error: () => this.anunciarConfirmacao(),
        }),
      );
  });
  /** O destino do comprovante de outro envio desta inscrição. */
  protected readonly rotaDoEnvio = (numero: number): readonly unknown[] => [
    '/inscricao',
    'comprovante',
    this.inscricaoId(),
    numero,
  ];
  /**
   * O CPF que o titular revela vem do login, sem consulta; só quando confere com o do comprovante,
   * que chega mascarado.
   */
  protected readonly cpf = computed(() => cpfRevelavel(this.usuario.user()?.cpf));
  private anunciarConfirmacao(): void {
    if (!this.primeiraLeitura) return;
    this.primeiraLeitura = false;
    afterNextRender(
      () => {
        const texto = this.textoDaConfirmacao();
        if (texto) this.anuncio.dizer(`${this.tituloDaConfirmacao} ${texto}`);
      },
      { injector: this.injector },
    );
  }
}
