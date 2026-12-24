import { EnvioComDesfecho } from '@uniplus/shared-core/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { ParecerDaBancaApi, type ParecerRegistradoDto } from '@uniplus/shared-data/selecao';
import { mensagensDasRecusas } from '@uniplus/shared-ui/components';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { avisarAoFecharAJanelaEnquanto } from '../../processo-seletivo/wizard/shared/aviso-ao-fechar-a-janela';
import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { AvisoDoParecerVigenteComponent } from './aviso-do-parecer-vigente.component';
import { EstadoDoParecer } from './estado-do-parecer';
import {
  FormularioDoParecerComponent,
  type ParecerAEnviar,
} from './formulario-do-parecer.component';
import { preencheOParecer } from './preenche-o-parecer';
import { TextoNaoRegistradoComponent } from './texto-nao-registrado.component';

const AVISO_DE_SAIDA =
  'O texto que você digitou ainda não foi enviado e não fica guardado. Sair mesmo assim?';

/** A área de ação do cadastro na análise documental: o parecer de quem está com ele. */
@Component({
  selector: 'sel-preenchimento-do-parecer',
  standalone: true,
  imports: [
    AvisoDoParecerVigenteComponent,
    FormularioDoParecerComponent,
    TextoNaoRegistradoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'form-grid form-grid--1col' },
  template: `
    @if (leitura.cadastro(); as cadastro) {
      @if (leitura.emTela(); as emTela) {
        @if (preenche()) {
          @if (cadastro.parecerVigente) {
            <sel-aviso-do-parecer-vigente [cadastro]="cadastro" [documentos]="documentos()" />
          }
          <sel-formulario-do-parecer
            [cadastro]="cadastro"
            [arquivosDe]="emTela"
            [etag]="leitura.etag()"
            [carregando]="leitura.carregando()"
            [envio]="envio"
            (registrado)="leitura.concluirAcao('Parecer registrado.')"
            (desatualizado)="leitura.reler()"
            (retirado)="retirar()"
          />
        } @else {
          <sel-texto-nao-registrado
            [textos]="estado.textos()"
            [textoDoAceite]="estado.textoDoAceite()"
          />
        }
      }
    }
  `,
})
export class PreenchimentoDoParecerComponent {
  private readonly confirmacao = inject(ConfirmacaoDeSaida);
  private readonly api = inject(ParecerDaBancaApi);
  /** Vive com a página: o formulário sai da tela e o envio pendente continua. */
  protected readonly envio = new EnvioComDesfecho<ParecerAEnviar, ParecerRegistradoDto>({
    chamar: (parecer, contexto) => this.api.registrar(parecer, contexto),
    identificar: () => 'parecer',
  });
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);

  readonly preenche = computed(() => preencheOParecer(this.leitura.cadastro()));
  protected readonly documentos = computed(() => {
    const cadastro = this.leitura.cadastro();
    return cadastro ? documentosDoCadastro(cadastro) : [];
  });
  private readonly temTextoNaoEnviado = computed(() => this.estado.temTextoDigitado());

  constructor() {
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    effect(() => {
      const cadastro = this.leitura.cadastro();
      if (cadastro) untracked(() => this.estado.sincronizar(cadastro));
    });
    avisarAoFecharAJanelaEnquanto(this.temTextoNaoEnviado);
  }

  /** Pergunta antes de sair só quando há texto a perder. */
  confirmarSaida(): boolean {
    return !this.temTextoNaoEnviado() || this.confirmacao.confirmar(AVISO_DE_SAIDA);
  }

  /** Tira os dados da tela e conserva o digitado, com o motivo que a API deu. */
  protected retirar(): void {
    const problema = this.envio.recusa()?.problema;
    if (!problema) return;
    const mensagens = mensagensDasRecusas(problema, { prefixos: [], textos: {} });
    this.leitura.retirar({ titulo: 'O parecer não foi registrado', mensagens });
  }

  private recomecar(): void {
    this.estado.limpar();
    this.envio.descartar();
  }
}
