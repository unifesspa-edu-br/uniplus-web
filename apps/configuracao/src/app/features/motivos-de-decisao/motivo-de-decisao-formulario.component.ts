import { textoDoFormatoDoCodigo } from '@uniplus/shared-utils';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import type { ItemDeVocabulario, Vocabulario } from '@uniplus/shared-data/utils';
import { SENTIDOS_DE_DECISAO } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DrawerComponent,
  FalhaDeLeituraDoCampoComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import { ModoDoMotivo, MotivoForm, mensagemDoCampo } from './motivo-de-decisao-form';
import type { RegraDaSubclassificacao } from './tipos-de-motivo';

@Component({
  selector: 'cfg-motivo-de-decisao-formulario',
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    DrawerComponent,
    FalhaDeLeituraDoCampoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './motivo-de-decisao-formulario.component.html',
  styleUrl: '../../shared/sobreposicao/sobreposicao.css',
  styles: [':host, :host > ui-drawer { display: contents; }'],
})
export class MotivoDeDecisaoFormularioComponent {
  protected readonly ajudaDoCodigo = textoDoFormatoDoCodigo(50);
  readonly aberto = input.required<boolean>();
  readonly form = input.required<FormGroup<MotivoForm>>();
  readonly titulo = input.required<string>();
  readonly tipo = input.required<string>();
  readonly controleDoTipo = input.required<FormControl<string>>();
  readonly tipos = input.required<readonly { codigo: string; rotulo: string }[]>();
  readonly erro = input.required<string | null>();
  readonly anuncio = input.required<string>();
  readonly modo = input.required<ModoDoMotivo>();
  readonly salvando = input.required<boolean>();
  readonly aguardandoReenvio = input.required<boolean>();
  readonly regra = input.required<RegraDaSubclassificacao>();
  readonly opcoesDeSubclassificacao = input.required<readonly ItemDeVocabulario[]>();
  readonly vocabularioDaSubclassificacao = input.required<Vocabulario<ItemDeVocabulario> | null>();
  readonly avisoDaSubclassificacao = input.required<string>();
  readonly salvar = output<void>();
  readonly cancelar = output<void>();

  /** Sem a opção lida, o motivo nasceria sem a marcação, que não se corrige depois. */
  protected readonly esperandoAOpcao = computed(() => {
    if (!this.criando() || this.aguardandoReenvio() || this.regra() !== 'facultativa') return false;
    const vocabulario = this.vocabularioDaSubclassificacao();
    return vocabulario !== null && (vocabulario.carregando() || vocabulario.recusada());
  });
  protected readonly indisponivel = computed(() => this.salvando() || this.esperandoAOpcao());
  protected readonly sentidos = SENTIDOS_DE_DECISAO;
  protected readonly criando = computed(() => this.modo() === 'criar');
  protected readonly rotuloDoBotao = computed(() => {
    if (this.salvando()) return 'Salvando...';
    return this.criando() ? 'Criar motivo' : 'Salvar motivo';
  });
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: this.aberto });
  /** Na edição o campo não muda, e o que foi gravado aparece mesmo sem o vocabulário. */
  protected readonly leituraDasSubclassificacoes = acompanharLeitura({
    falha: computed(() =>
      this.criando() ? (this.vocabularioDaSubclassificacao()?.erro() ?? null) : null,
    ),
    pendente: computed(() => this.vocabularioDaSubclassificacao()?.carregando() ?? false),
    recarregar: () => this.vocabularioDaSubclassificacao()?.recarregar(),
    destino: () => document.getElementById('cfg-motivo-subclassificacao'),
    assunto: 'as subclassificações',
  });

  /** O X e o Esc da gaveta cancelam como o botão Cancelar: quem decide fechar é a edição. */
  protected aoMudarVisibilidade(visivel: boolean): void {
    if (!visivel) this.cancelar.emit();
  }

  protected aoClicarEmSalvar(evento: Event): void {
    if (this.indisponivel()) evento.preventDefault();
  }

  /** Guarda um só código: marcar uma opção desmarca a outra, e nada é escolhido sozinho. */
  protected aoMarcarSubclassificacao(codigo: string, evento: Event): void {
    const marcada = (evento.target as HTMLInputElement).checked;
    this.form().controls.subclassificacao.setValue(marcada ? codigo : '');
  }

  protected erroDoCampo(nome: keyof MotivoForm): string | null {
    return mensagemDoCampo(this.form().controls[nome]);
  }

  protected aoEnviar(): void {
    if (this.indisponivel()) return;
    this.salvar.emit();
    if (this.controleDoTipo().invalid) {
      document.getElementById('cfg-motivo-tipo')?.focus();
    } else if (this.form().invalid) this.foco.focarPrimeiroInvalido();
  }
}
