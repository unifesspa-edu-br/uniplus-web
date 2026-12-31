import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { CampoDoCandidatoComponent } from './campo-do-candidato';
import { ConfirmacaoDoEmailComponent } from './confirmacao-do-email.component';
import { CONFIRMACAO_DO_EMAIL_NO_FORMULARIO } from './confirmacao-do-email-no-formulario';
import type { ApresentacaoDoTextoLivre } from './controle-do-campo';
import { type ConferenciaDasSecoes } from './conferencia-das-secoes';
import type { OQueSeEnvia } from './envio-de-documentos';
import { mensagemDosErros, type RespostaFixa } from './formulario-do-candidato.model';
import { GrupoDoCandidatoComponent } from './grupo-do-candidato';
import { lerEnvio } from './interpretador/interpretador';
import type { EnvioDasRespostas, ValorJson } from './interpretador/regras-do-formulario';
import { entradasDoPasso, type CampoNoPasso, type PassoDoFormulario } from './passos-do-formulario';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import { type RecusasVigentes } from './recusas-vigentes';
import { dadoDaUf } from './regras-do-campo';
import { type RespostasDoFormulario } from './respostas-do-formulario';
import {
  chaveDaResposta,
  type MunicipiosGravados,
  rotuloGravadoDa,
} from './valor-de-municipio-gravado';

/** Os campos e os grupos da seção atual, que levam cada resposta às respostas do formulário. */
@Component({
  selector: 'insc-campos-da-secao',
  standalone: true,
  imports: [CampoDoCandidatoComponent, GrupoDoCandidatoComponent, ConfirmacaoDoEmailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './campos-da-secao.html',
})
export class CamposDaSecaoComponent {
  protected readonly confirmacaoDoEmail = inject(CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, {
    optional: true,
  });
  readonly passo = input.required<PassoDoFormulario>();
  readonly respostas = input.required<RespostasDoFormulario>();
  readonly recusas = input.required<RecusasVigentes>();
  readonly conferencia = input.required<ConferenciaDasSecoes>();
  readonly idBase = input.required<string>();
  readonly mostrarPendencia = input.required<boolean>();
  readonly respostasFixas = input.required<Readonly<Partial<Record<string, RespostaFixa>>>>();
  /** Os motivos que a conta dá ao nome social; quem hospeda decide, o campo só mostra. */
  readonly avisosDoNomeSocial = input<readonly string[] | null>(null);
  readonly permissao = input.required<PermissaoDeEdicao | null>();
  readonly municipiosGravados = input.required<MunicipiosGravados>();
  readonly envio = input.required<EnvioDasRespostas | null>();
  readonly apresentacaoDoTextoLivre = input.required<ApresentacaoDoTextoLivre>();
  readonly documentosAnexados = input.required<ReadonlyMap<string, number>>();
  readonly oQueSeEnvia = input.required<OQueSeEnvia>();

  protected readonly mensagemDosErros = mensagemDosErros;
  protected readonly entradas = computed(() => entradasDoPasso(this.passo()));

  protected responder(dado: string, valor: ValorJson | undefined): void {
    this.respostas().responder(dado, valor);
    if (this.confirmacaoDoEmail?.resposta()?.dadoCodigo === dado) {
      this.confirmacaoDoEmail.enderecoAlterado(valor);
    }
  }
  /** O dia do envio, que os campos de data usam para dizer os limites; nulo sem envio que valha. */
  protected readonly diaDoEnvio = computed(() => {
    const dia = lerEnvio(this.envio());
    return typeof dia === 'string' ? dia : null;
  });

  protected respostaDaUf(campo: CampoNoPasso): ValorJson | undefined {
    const dado = dadoDaUf(campo.regra);
    return dado === null ? undefined : this.respostas().respostasComAsFixas()[dado];
  }

  protected rotuloGravado(dado: string): string | null {
    return rotuloGravadoDa(
      this.municipiosGravados(),
      chaveDaResposta(dado),
      this.respostas().respostas()[dado],
    );
  }
}
