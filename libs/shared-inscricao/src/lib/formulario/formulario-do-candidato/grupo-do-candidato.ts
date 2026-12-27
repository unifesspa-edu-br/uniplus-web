import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IndisponivelPeloMotivoDirective } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { CampoDoCandidatoComponent } from './campo-do-candidato';
import type { ApresentacaoDoTextoLivre } from './controle-do-campo';
import type { OQueSeEnvia } from './envio-de-documentos';
import { type CampoNoPasso, type GrupoNoPasso } from './passos-do-formulario';
import {
  type OcorrenciaNaTela,
  ocorrenciasNaTela,
  campoVisivelDaRecusa,
  parteVisivelDaRecusa,
} from './ocorrencias-na-tela';
import { ocorrenciasSemMotivoVisivel } from './pendencias-do-passo';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import { RemocaoDaOcorrenciaComponent } from './remocao-da-ocorrencia';
import { dadoDaUf } from './regras-do-campo';
import { type ErroDoServidor, mensagemDosErros } from './formulario-do-candidato.model';
import { type EstadoDaConfirmacao } from './confirmacao-do-campo';
import {
  DADO_PARENTESCO,
  indiceDaOcorrenciaDoCandidato,
  PROPRIO_CANDIDATO,
} from './interpretador/ocorrencia-do-candidato';
import type { OcorrenciaSimulada, ValorJson } from './interpretador/regras-do-formulario';
import {
  chaveDaResposta,
  rotuloGravadoDa,
  type MunicipiosGravados,
} from './valor-de-municipio-gravado';

/**
 * Um grupo repetível, como a composição familiar: cada ocorrência com os campos dela, e acrescentar ou
 * remover ocorrência dentro do mínimo e do máximo. No grupo de mínimo zero, o candidato pode declarar
 * que não há ocorrência — a lista vazia é resposta, diferente de não responder. No grupo que inclui o
 * candidato, a ocorrência dele nasce com o parentesco de próprio candidato e não sai da lista.
 */
@Component({
  selector: 'insc-grupo-do-candidato',
  standalone: true,
  imports: [
    CampoDoCandidatoComponent,
    IndisponivelPeloMotivoDirective,
    RemocaoDaOcorrenciaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="formulario-candidato__grupo" [attr.aria-describedby]="descritoPor()">
      <legend
        #legenda
        class="field__label"
        [class.is-required]="obrigatorio() && !somenteLeitura()"
        tabindex="-1"
      >
        {{ grupo().rotulo }}
        @if (obrigatorio() && !somenteLeitura()) {
          <span class="sr-only"> (obrigatório)</span>
        }
      </legend>
      @if (avisaLeitura()) {
        <p class="field__hint" [id]="id() + '-leitura'">Só para leitura.</p>
      } @else if (!somenteLeitura()) {
        <p class="field__hint" [id]="id() + '-limites'">{{ limites() }}</p>
      }

      @if (ocorrencias() === undefined) {
        @if (somenteLeitura()) {
          <p class="formulario-candidato__declaracao">Sem resposta</p>
        }
      } @else if (naTela().length === 0 && minimo() === 0) {
        <p class="formulario-candidato__declaracao">
          Declarado: não há {{ grupo().rotulo.toLocaleLowerCase('pt-BR') }}.
        </p>
        @if (!somenteLeitura()) {
          <button
            type="button"
            class="btn btn--tertiary btn--sm"
            (click)="ocorrenciasChange.emit(undefined)"
          >
            Desfazer a declaração
          </button>
        }
      }

      @for (ocorrencia of naTela(); track ocorrencia.id; let i = $index) {
        <section
          role="group"
          class="formulario-candidato__ocorrencia"
          [attr.aria-labelledby]="id() + '-' + i + '-titulo'"
        >
          <h4
            class="formulario-candidato__ocorrencia-titulo"
            [id]="id() + '-' + i + '-titulo'"
            [attr.data-campo]="campoDaOcorrencia(ocorrencia.id)"
            [attr.tabindex]="erroDaOcorrencia(ocorrencia.id) ? -1 : null"
            [attr.aria-describedby]="
              erroDaOcorrencia(ocorrencia.id) ? id() + '-' + i + '-recusa' : null
            "
          >
            {{ ocorrencia.titulo }}
          </h4>
          @if (erroDaOcorrencia(ocorrencia.id); as recusa) {
            <span class="field__error" [id]="id() + '-' + i + '-recusa'">{{ recusa }}</span>
          }
          @for (campo of ocorrencia.campos; track campo.campo.dadoCodigo) {
            <insc-campo-do-candidato
              [attr.data-campo]="campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo)"
              [noPasso]="campo"
              [permissao]="permissao()"
              [caminho]="campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo)"
              [id]="id() + '-' + i + '-' + campo.campo.dadoCodigo"
              [resposta]="ocorrencia.respostas[campo.campo.dadoCodigo]"
              [rotuloGravado]="rotuloGravado(ocorrencia, campo.campo.dadoCodigo)"
              [respostaDaUf]="respostaDaUf(campo, ocorrencia.respostas)"
              [mostrarPendencia]="mostrarPendencia()"
              [diaDoEnvio]="diaDoEnvio()"
              [apresentacaoDoTextoLivre]="apresentacaoDoTextoLivre()"
              [erroDoServidor]="
                mensagemDosErros(
                  errosParaExibir(),
                  campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo)
                )
              "
              [erroBairro]="
                mensagemDosErros(
                  errosParaExibir(),
                  campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo) + '.bairro'
                )
              "
              [erroLogradouro]="
                mensagemDosErros(
                  errosParaExibir(),
                  campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo) + '.logradouro'
                )
              "
              [confirmacao]="
                confirmacoes().get(campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo)) ?? null
              "
              (respondida)="responder(i, campo.campo.dadoCodigo, $event)"
              (confirmada)="
                confirmada.emit({
                  campo: campoNoServidor(ocorrencia.id, campo.campo.dadoCodigo),
                  texto: $event,
                })
              "
            />
          }
          @if (!ocorrencia.doCandidato && !somenteLeitura()) {
            <insc-remocao-da-ocorrencia
              [titulo]="ocorrencia.titulo"
              [documentosAnexados]="documentosAnexados().get(ocorrencia.id) ?? 0"
              [oQueSeEnvia]="oQueSeEnvia()"
              [destinoDoFoco]="legenda"
              (confirmada)="remover(i)"
            />
          }
        </section>
      }

      @if (!somenteLeitura()) {
        <div class="formulario-candidato__acoes-do-grupo">
          @if (grupo().ocorrencias.incluiCandidato && !temOcorrenciaDoCandidato()) {
            <button
              type="button"
              class="btn btn--secondary btn--sm"
              [uiIndisponivelPeloMotivo]="cheio() ? id() + '-limites' : null"
              (click)="acrescentar(true)"
            >
              Incluir você na lista
            </button>
          } @else {
            <button
              type="button"
              class="btn btn--secondary btn--sm btn--quebrar-linha"
              [uiIndisponivelPeloMotivo]="cheio() ? id() + '-limites' : null"
              (click)="acrescentar(false)"
            >
              {{ grupo().ocorrencias.incluiCandidato ? 'Acrescentar pessoa' : 'Acrescentar' }}
            </button>
          }
          @if (minimo() === 0 && naTela().length === 0 && ocorrencias() === undefined) {
            <button
              type="button"
              class="btn btn--tertiary btn--sm btn--quebrar-linha"
              (click)="ocorrenciasChange.emit([])"
            >
              Declarar que não há {{ grupo().rotulo.toLocaleLowerCase('pt-BR') }}
            </button>
          }
        </div>
      }

      @if (problemas().length > 0) {
        <span class="field__error" [id]="id() + '-erro'">
          @for (problema of problemas(); track problema) {
            {{ problema }}
          }
        </span>
      }
    </fieldset>
  `,
})
export class GrupoDoCandidatoComponent {
  readonly noPasso = input.required<GrupoNoPasso>();
  /** As ocorrências respondidas; `undefined` é o grupo ainda sem resposta. */
  readonly ocorrencias = input<readonly OcorrenciaSimulada[] | undefined>(undefined);
  /** As respostas do candidato fora do grupo, para a UF de um campo de município. */
  readonly respostasDoCandidato = input<Readonly<Record<string, ValorJson>>>({});
  /** O nome gravado de cada município da inscrição enviada, pela chave da resposta. */
  readonly municipiosGravados = input<MunicipiosGravados>({});
  readonly id = input.required<string>();
  readonly mostrarPendencia = input<boolean>(false);
  /** O dia do envio, `AAAA-MM-DD`, que os campos de data usam para dizer os limites. */
  readonly diaDoEnvio = input<string | null>(null);
  readonly apresentacaoDoTextoLivre = input<ApresentacaoDoTextoLivre>('uma-linha');
  /** As recusas do servidor dentro do grupo: as do grupo, as de uma ocorrência e as de um campo dela. */
  readonly errosDoServidor = input<readonly ErroDoServidor[]>([]);

  /** A confirmação de cada subitem que a pede, pelo código com que o servidor o nomeia. */
  readonly confirmacoes = input<ReadonlyMap<string, EstadoDaConfirmacao>>(new Map());
  /** O que se pode mudar; sem ela, o grupo se edita como sempre. */
  readonly permissao = input<PermissaoDeEdicao | null>(null);
  /** Quantos documentos de cada pessoa têm arquivo anexado, pela chave dela. */
  readonly documentosAnexados = input.required<ReadonlyMap<string, number>>();
  readonly oQueSeEnvia = input.required<OQueSeEnvia>();

  readonly ocorrenciasChange = output<readonly OcorrenciaSimulada[] | undefined>();
  /** O candidato digitou a confirmação de um subitem; o grupo não a guarda. */
  readonly confirmada = output<{ readonly campo: string; readonly texto: string }>();

  protected readonly grupo = computed(() => this.noPasso().grupo);
  protected readonly obrigatorio = computed(
    () => this.noPasso().avaliado.regras.obrigatorio === 'VERDADEIRO',
  );
  /** Sem poder mudar o grupo, ninguém entra nem sai dele; cada campo decide por si. */
  protected readonly somenteLeitura = computed(
    () => this.permissao()?.motivoDaLeitura(this.grupo().codigo) != null,
  );
  /** Com um dado pedido dentro, o grupo não se diz só para leitura. */
  protected readonly avisaLeitura = computed(
    () => this.somenteLeitura() && !this.permissao()?.temPedidoNoGrupo(this.grupo().codigo),
  );
  private readonly lista = computed(() => this.ocorrencias() ?? []);
  /** O mínimo e o máximo de ocorrências; o máximo nulo é sem limite. */
  protected readonly minimo = computed(() => this.grupo().ocorrencias.minimo);
  protected readonly maximo = computed(() => this.grupo().ocorrencias.maximo ?? null);
  protected readonly cheio = computed(() => {
    const maximo = this.maximo();
    return maximo !== null && this.lista().length >= maximo;
  });
  /**
   * A ocorrência do candidato: a primeira com o parentesco de próprio candidato, no grupo que o inclui.
   * Outra com o mesmo parentesco é um integrante como os demais, que se corrige ou remove.
   */
  private readonly indiceDoCandidato = computed(() =>
    indiceDaOcorrenciaDoCandidato(
      this.grupo().ocorrencias.incluiCandidato,
      this.lista().map((o) => o.respostas),
    ),
  );
  protected readonly temOcorrenciaDoCandidato = computed(() => this.indiceDoCandidato() !== null);

  protected readonly limites = computed(() => {
    const minimo = this.minimo();
    const maximo = this.maximo();
    if (maximo !== null)
      return minimo === maximo ? `Informe ${minimo}.` : `Informe de ${minimo} a ${maximo}.`;
    return minimo > 0 ? `Informe ao menos ${minimo}.` : 'Informe quantos houver.';
  });

  /** Cada ocorrência com os campos que aparecem nela, na ordem do grupo. */
  protected readonly naTela = computed(() =>
    ocorrenciasNaTela(this.noPasso(), this.lista(), this.indiceDoCandidato()),
  );

  protected readonly problemas = computed(() => [
    ...this.problemasDoPreenchimento(),
    ...this.errosDoServidor()
      .filter((erro) => erro.destino.tipo === 'grupo')
      .map((e) => e.mensagem),
  ]);

  protected readonly mensagemDosErros = mensagemDosErros;

  protected campoDaOcorrencia(ocorrencia: string): string {
    return `${this.grupo().codigo}.${ocorrencia}`;
  }

  protected readonly errosParaExibir = computed(() =>
    this.errosDoServidor().map((erro) => {
      const destino = erro.destino;
      if (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia') return erro;
      const campos = this.naTela().find((item) => item.id === destino.identificador)?.campos ?? [];
      const visivel = campoVisivelDaRecusa(destino, campos);
      if (parteVisivelDaRecusa(erro.campo, destino, visivel)) return erro;
      return { ...erro, campo: visivel ?? erro.campo };
    }),
  );

  protected erroDaOcorrencia(ocorrencia: string): string | null {
    return (
      mensagemDosErros(
        this.errosParaExibir().filter(
          (erro) =>
            erro.destino.tipo === 'ocorrencia' || erro.destino.tipo === 'campo-da-ocorrencia',
        ),
        this.campoDaOcorrencia(ocorrencia),
      ) || null
    );
  }

  /**
   * O que manda a pessoa mexer na lista não aparece quando ninguém pode entrar nem sair dela; a pendência
   * sem pergunta aparece enquanto houver dado pedido dentro.
   */
  private problemasDoPreenchimento(): string[] {
    if (this.avisaLeitura()) return [];
    if (this.somenteLeitura()) return this.problemasSemMotivoVisivel();
    const semResposta = this.obrigatorio() && this.ocorrencias() === undefined;
    return [
      ...(this.mostrarPendencia() && semResposta ? ['Responda este grupo.'] : []),
      ...this.problemasDaContagem(),
      ...this.problemasSemMotivoVisivel(),
    ];
  }

  private problemasSemMotivoVisivel(): string[] {
    if (!this.mostrarPendencia() || !this.obrigatorio()) return [];
    return ocorrenciasSemMotivoVisivel(this.noPasso().avaliado).map(
      (i) =>
        `${this.naTela()[i].titulo}: não foi possível avaliar os dados. Confira a data de nascimento e as respostas. ` +
        'Se estiverem certas, procure o atendimento do processo seletivo.',
    );
  }

  private problemasDaContagem(): string[] {
    const { ocorrencias } = this.noPasso().avaliado;
    return [
      ...(ocorrencias.contagemValida ? [] : [this.limites()]),
      ...(ocorrencias.ocorrenciaDoCandidatoValida ? [] : ['Inclua você na lista uma única vez.']),
    ];
  }

  protected rotuloGravado(ocorrencia: OcorrenciaNaTela, dado: string): string | null {
    return rotuloGravadoDa(
      this.municipiosGravados(),
      chaveDaResposta(dado, { grupo: this.grupo().codigo, id: ocorrencia.id }),
      ocorrencia.respostas[dado],
    );
  }

  /** Como o servidor nomeia o campo de uma ocorrência. */
  protected campoNoServidor(ocorrencia: string, dado: string): string {
    return `${this.grupo().codigo}.${ocorrencia}.${dado}`;
  }

  protected readonly descritoPor = computed(() =>
    idsDeDescricao(
      this.avisaLeitura() ? `${this.id()}-leitura` : null,
      this.somenteLeitura() ? null : `${this.id()}-limites`,
      this.problemas().length > 0 ? `${this.id()}-erro` : null,
    ),
  );

  protected respostaDaUf(
    campo: CampoNoPasso,
    daOcorrencia: Readonly<Record<string, ValorJson>>,
  ): ValorJson | undefined {
    const dado = dadoDaUf(campo.regra);
    return dado === null ? undefined : (daOcorrencia[dado] ?? this.respostasDoCandidato()[dado]);
  }

  protected acrescentar(doCandidato: boolean): void {
    if (this.cheio()) return;
    const nova: OcorrenciaSimulada = {
      id: crypto.randomUUID(),
      respostas: doCandidato ? { [DADO_PARENTESCO]: PROPRIO_CANDIDATO } : {},
    };
    this.ocorrenciasChange.emit(doCandidato ? [nova, ...this.lista()] : [...this.lista(), nova]);
  }

  /** Remover o último integrante volta o grupo a sem resposta: declarar que não há é uma escolha à parte. */
  protected remover(indice: number): void {
    const restantes = this.lista().filter((_, i) => i !== indice);
    this.ocorrenciasChange.emit(restantes.length === 0 ? undefined : restantes);
  }

  protected responder(indice: number, dado: string, valor: ValorJson | undefined): void {
    this.ocorrenciasChange.emit(
      this.lista().map((ocorrencia, i) => {
        if (i !== indice) return ocorrencia;
        const respostas = { ...(ocorrencia.respostas ?? {}) };
        if (valor === undefined) delete respostas[dado];
        else respostas[dado] = valor;
        return { ...ocorrencia, respostas };
      }),
    );
  }
}
