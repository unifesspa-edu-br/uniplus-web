import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  type WritableSignal,
} from '@angular/core';
import { ReactiveFormsModule, type FormControl } from '@angular/forms';
import { useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  portariaRequest,
  portariasRequest,
  type DetalheDaPortariaDto,
  type PessoaDaPortariaDto,
  type PortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  SelectComponent,
  SpinnerComponent,
  acompanharLeituraDaTela,
} from '@uniplus/shared-ui/components';

import { outrasBancasDaPessoa } from './bancas-da-pessoa';
import { opcoesDasPessoas } from './opcoes-das-pessoas';

const NINGUEM =
  'Ninguém desta portaria pode ser escolhido: é preciso estar com o termo verificado e fora da composição.';

/**
 * Escolhe quem entra na banca: primeiro a portaria que cobre a análise, depois a pessoa dela. As
 * pessoas só são lidas depois de escolhida a portaria, porque cada leitura registra acesso. Só
 * aparece quem está com o termo verificado. De quem se escolhe, mostra as outras bancas e os
 * horários delas, sem julgar conflito: quem recusa é a API.
 */
@Component({
  selector: 'sel-escolha-da-pessoa',
  imports: [
    AlertComponent,
    FalhaDeLeituraComponent,
    ReactiveFormsModule,
    SelectComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escolha-da-pessoa.component.html',
  host: { '[style.display]': "'contents'" },
})
export class EscolhaDaPessoaComponent {
  readonly processoId = input.required<string>();
  readonly analiseId = input.required<string>();
  /** A banca que está sendo montada, que não conta entre as outras da pessoa. */
  readonly bancaId = input.required<string>();
  readonly portaria = input.required<FormControl<string>>();
  readonly pessoa = input.required<FormControl<string>>();
  readonly erroDaPortaria = input('');
  readonly erroDaPessoa = input('');
  /** Pessoas que não se oferecem, por já estarem na composição. */
  readonly semEstas = input<readonly string[]>([]);

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly portariaEscolhida = signal('');
  private readonly pessoaEscolhida = signal('');

  private readonly lista = useApiResource<readonly PortariaDto[]>(() =>
    portariasRequest(this.basePath, this.processoId(), this.analiseId()),
  );
  private readonly detalhe = useApiResource<DetalheDaPortariaDto>(() => {
    const portariaId = this.portariaEscolhida();
    return portariaId === ''
      ? undefined
      : portariaRequest(this.basePath, { processoId: this.processoId(), portariaId });
  });
  protected readonly leituraDaLista = acompanharLeituraDaTela(this.lista, () => this.destino());
  protected readonly leituraDasPessoas = acompanharLeituraDaTela(
    this.detalhe,
    () => this.destino(),
    { registro: this.portariaEscolhida },
  );
  protected readonly lendo = computed(() => this.lista.isLoading() || this.detalhe.isLoading());
  protected readonly semPortaria = computed(() => this.lista.data()?.length === 0);
  protected readonly portarias = computed(() =>
    (this.lista.data() ?? []).map(({ id, numero }) => ({
      value: id,
      label: `Portaria ${numero}`,
    })),
  );
  protected readonly pessoas = computed(() =>
    opcoesDasPessoas(this.detalhe.data()?.pessoas ?? [], this.semEstas()),
  );
  protected readonly dicaDaPessoa = computed(() =>
    this.detalhe.data() !== null && this.pessoas().length === 0 ? NINGUEM : '',
  );
  protected readonly outrasBancas = computed(() =>
    outrasBancasDaPessoa(this.lida(this.pessoaEscolhida())?.bancas ?? [], this.bancaId()),
  );

  constructor() {
    this.acompanhar(this.portaria, this.portariaEscolhida);
    this.acompanhar(this.pessoa, this.pessoaEscolhida);
    effect(() => {
      const [unica, outra] = this.portarias();
      if (unica && !outra && this.portariaEscolhida() === '') {
        untracked(() => this.portaria().setValue(unica.value));
      }
    });
  }

  /** O nome de quem foi escolhido, para identificar o pedido sem resposta. */
  nomeDa(pessoaId: string): string {
    return this.lida(pessoaId)?.nome ?? '';
  }

  protected trocarDePortaria(): void {
    this.pessoa().reset();
  }

  private lida(pessoaId: string): PessoaDaPortariaDto | undefined {
    return this.detalhe.data()?.pessoas.find(({ id }) => id === pessoaId);
  }

  /** Espelha em `alvo` o que está no controle. */
  private acompanhar(controleDe: () => FormControl<string>, alvo: WritableSignal<string>): void {
    effect((aoRefazer) => {
      const controle = controleDe();
      alvo.set(controle.value);
      const mudancas = controle.valueChanges.subscribe((id) => alvo.set(id));
      aoRefazer(() => mudancas.unsubscribe());
    });
  }

  private destino(): HTMLElement | null {
    return this.host.nativeElement.querySelector('select');
  }
}
