import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  ManifestacaoDeInteresseCodigo,
  type LocalDaManifestacao,
} from '@uniplus/shared-data/selecao';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  EstadoDaLeituraComponent,
} from '@uniplus/shared-ui/components';
import { acharFaseDasChamadas } from '../chamadas/fase-das-chamadas';
import { lerPrevisaoDaManifestacao } from './previsao-da-manifestacao';
import { ListaDeConfirmacoesComponent } from './lista-de-confirmacoes.component';
import { PrazoDaChamadaComponent } from './prazo-da-chamada.component';
import { SeletorDaChamadaComponent } from './seletor-da-chamada.component';

/** O número que o endereço traz; o que não serve abre a 1ª chamada. */
function numeroDoEndereco(valor: string | undefined): number {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 1 ? numero : 1;
}

/** O prazo da manifestação de interesse de uma chamada e quem a confirmou. */
@Component({
  selector: 'ing-manifestacao-de-interesse',
  standalone: true,
  imports: [
    RouterLink,
    EmptyStateComponent,
    EstadoDaLeituraComponent,
    ListaDeConfirmacoesComponent,
    PageHeaderComponent,
    PrazoDaChamadaComponent,
    SeletorDaChamadaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manifestacao-de-interesse.page.html',
})
export class ManifestacaoDeInteressePage {
  readonly processoId = input.required<string>();
  readonly faseChave = input.required<string>();
  readonly chamada = input<string>();

  private readonly permissoes = inject(PermissoesService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly idDoCorpo = 'ing-manifestacao-da-chamada';
  protected readonly fase = acharFaseDasChamadas({
    processoId: this.processoId,
    faseChave: this.faseChave,
    destino: () => this.elemento.nativeElement.querySelector('h1'),
  });
  protected readonly configuracao = lerPrevisaoDaManifestacao(this.fase.endereco, () =>
    this.elemento.nativeElement.querySelector('h1'),
  );
  protected readonly podeDefinir = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.manifestacoesDeInteresseDefinirPrazo),
  );
  protected readonly podeConsultar = computed(() =>
    this.permissoes.temAlguma(PERMISSAO.selecao.manifestacoesDeInteresseConsultar),
  );
  private readonly previsao = computed(() => this.configuracao.previsao()?.codigo);
  protected readonly semPrevisao = computed(
    () => this.configuracao.leitura.situacao() === 'lida' && this.configuracao.previsao() === null,
  );
  protected readonly umaVez = computed(
    () => this.previsao() === ManifestacaoDeInteresseCodigo.UMA_VEZ,
  );
  protected readonly numero = computed(() =>
    this.umaVez() ? 1 : numeroDoEndereco(this.chamada()),
  );
  protected readonly locais = computed<readonly LocalDaManifestacao[]>(() => {
    const endereco = this.fase.endereco();
    return endereco && this.configuracao.leitura.situacao() === 'lida' && this.previsao()
      ? [{ ...endereco, numeroDaChamada: this.numero() }]
      : [];
  });
  protected readonly recusaDoNumero = linkedSignal({ source: this.numero, computation: () => '' });
  /** Trocar de chamada com o envio não resolvido descartaria o formulário que o repete. */
  protected readonly esperaDoEnvio = linkedSignal<number, string | null>({
    source: this.numero,
    computation: () => null,
  });
  /** Com uma só fase em chamadas, voltar à escolha da fase traria a pessoa de volta a esta tela. */
  protected readonly soUmaFase = computed(() => {
    return this.fase.quantidadeDeFases() === 1;
  });

  protected chaveDoLocal(local: LocalDaManifestacao): string {
    return `${local.faseId}|${local.numeroDaChamada}`;
  }

  protected verChamada(numero: number): void {
    void this.router.navigate([], { relativeTo: this.rota, queryParams: { chamada: numero } });
  }
}
