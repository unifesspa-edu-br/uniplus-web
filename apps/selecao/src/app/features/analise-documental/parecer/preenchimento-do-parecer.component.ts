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
import { SOMENTE_AS_MENSAGENS_DA_API } from '@uniplus/shared-ui/components';

import { DocumentosDoCadastroPipe } from '../cadastro/documentos-do-cadastro.pipe';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { retiradaPelaRecusaDoAto } from '../cadastro/providencia-da-recusa';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { AvisoDoParecerVigenteComponent } from './aviso-do-parecer-vigente.component';
import { EstadoDoParecer } from './estado-do-parecer';
import {
  FormularioDoParecerComponent,
  type ParecerAEnviar,
} from './formulario-do-parecer.component';
import { preencheOParecer } from './preenche-o-parecer';
import { TextoNaoRegistradoComponent } from './texto-nao-registrado.component';

/** A área de ação do cadastro na análise documental: o parecer de quem está com ele. */
@Component({
  selector: 'sel-preenchimento-do-parecer',
  standalone: true,
  imports: [
    AvisoDoParecerVigenteComponent,
    DocumentosDoCadastroPipe,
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
            <sel-aviso-do-parecer-vigente
              [cadastro]="cadastro"
              [documentos]="cadastro | selDocumentosDoCadastro"
            />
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
            (negado)="conferirAcesso()"
          />
        } @else {
          <sel-texto-nao-registrado
            [textos]="estado.textos()"
            [textoDoAceite]="estado.textoDoAceite()"
            [semDesfecho]="envio.semDesfecho()"
          />
        }
      }
    }
  `,
})
export class PreenchimentoDoParecerComponent {
  private readonly api = inject(ParecerDaBancaApi);
  /** Vive com a página: o formulário sai da tela e o envio pendente continua. */
  protected readonly envio = new EnvioComDesfecho<ParecerAEnviar, ParecerRegistradoDto>({
    chamar: (parecer, contexto) => this.api.registrar(parecer, contexto),
    identificar: () => 'parecer',
  });
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);

  readonly preenche = computed(() => preencheOParecer(this.leitura.cadastro()));

  constructor() {
    effect(() => {
      this.leitura.emTela();
      untracked(() => this.recomecar());
    });
    effect(() => {
      const cadastro = this.leitura.cadastro();
      if (cadastro) untracked(() => this.estado.sincronizar(cadastro));
    });
  }

  /** O acesso ao cadastro terminou: o que foi lido e o envio dele não ficam guardados. */
  descartarOsDados(): void {
    this.estado.descartarOsDados(this.envio.semDesfecho());
    this.envio.descartar();
  }

  /** Tira os dados da tela e conserva o digitado, com o motivo da retirada. */
  protected retirar(): void {
    const problema = this.envio.recusa()?.problema;
    if (!problema) return;
    const titulo = this.titulo();
    this.leitura.retirar(retiradaPelaRecusaDoAto(problema, titulo, SOMENTE_AS_MENSAGENS_DA_API));
  }

  protected conferirAcesso(): void {
    void this.leitura.conferirAcesso(this.titulo());
  }

  private titulo(): string {
    return tituloDoRegistro(this.envio, 'O parecer não foi registrado');
  }

  private recomecar(): void {
    this.estado.limpar();
    this.envio.descartar();
  }
}
