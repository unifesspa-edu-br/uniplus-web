import { FormControl, FormGroup, Validators } from '@angular/forms';
import {
  AtualizarCampusCommand,
  CampusDto,
  CriarCampusCommand,
} from '@uniplus/shared-data/configuracao';
import type { EnderecoEstruturado } from '@uniplus/shared-ui/components';
import {
  cidadeObrigatoriaValidator,
  enderecoEstruturadoDe,
  enderecoObrigatorioParaCommand,
} from '../../shared/endereco';
import {
  controleDeTexto,
  controlNameFromBackendField,
  nullIfBlank,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';

/** Código de wire do 409 de sigla duplicada. */
export const CAMPUS_SIGLA_JA_EXISTE_CODE = 'uniplus.configuracao.campus.sigla_ja_existe';

function semEspacosInternos(value: string): boolean {
  return !/\S\s+\S/u.test(value);
}

export interface CampusForm {
  sigla: FormControl<string>;
  nome: FormControl<string>;
  codigoEmec: FormControl<string>;
  endereco: FormControl<EnderecoEstruturado | null>;
}

type ValoresDoCampus = ReturnType<FormGroup<CampusForm>['getRawValue']>;

export const CAMPUS_EM_BRANCO: ValoresDoCampus = {
  sigla: '',
  nome: '',
  codigoEmec: '',
  endereco: null,
};

const CONTROLES_DO_SERVIDOR: ReadonlySet<string> = new Set<keyof CampusForm>([
  'sigla',
  'nome',
  'codigoEmec',
]);

export function criarFormularioDeCampus(): FormGroup<CampusForm> {
  return new FormGroup<CampusForm>({
    sigla: controleDeTexto(obrigatorioNaoEmBranco, Validators.maxLength(20), (control) =>
      semEspacosInternos(control.value) ? null : { espacosInternos: true },
    ),
    nome: controleDeTexto(obrigatorioNaoEmBranco, Validators.maxLength(200)),
    codigoEmec: controleDeTexto(Validators.maxLength(20)),
    endereco: new FormControl<EnderecoEstruturado | null>(null, {
      validators: [cidadeObrigatoriaValidator],
    }),
  });
}

export function valoresDoCampus(campus: CampusDto): ValoresDoCampus {
  return {
    sigla: campus.sigla,
    nome: campus.nome,
    codigoEmec: campus.codigoEmec ?? '',
    endereco: enderecoEstruturadoDe(campus.cidade, campus.endereco),
  };
}

/** O controle do formulário que corresponde ao campo recusado pelo servidor, se houver. */
export function controleDoCampoDoServidor(field: string): keyof CampusForm | null {
  return controlNameFromBackendField<keyof CampusForm>(field, CONTROLES_DO_SERVIDOR);
}

export function comandoDeCriacao(valores: ValoresDoCampus): CriarCampusCommand {
  // A cidade é obrigatória (validator cidadeObrigatoria) e o envio fica bloqueado sem ela; se
  // mesmo assim faltar, os campos vão vazios e a API recusa cada um no seu controle.
  return {
    sigla: valores.sigla.trim(),
    nome: valores.nome.trim(),
    codigoEmec: nullIfBlank(valores.codigoEmec),
    ...enderecoObrigatorioParaCommand(valores.endereco),
  };
}

export function comandoDeAtualizacao(id: string, valores: ValoresDoCampus): AtualizarCampusCommand {
  return { id, ...comandoDeCriacao(valores) };
}
