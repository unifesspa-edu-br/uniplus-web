import { FormControl, FormGroup, Validators } from '@angular/forms';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';
import {
  TipoEtapaDto,
  type AvaliacaoDasEtapasInput,
  type AtualizarTipoEtapaCommand,
  type CriarTipoEtapaCommand,
} from '@uniplus/shared-data/configuracao';
import {
  controlNameFromBackendField,
  controleDeMarca,
  controleDeTexto,
  nullIfBlank,
  obrigatorioNaoEmBranco,
} from '../../shared/formulario';

export interface EtapaForm {
  codigo: FormControl<string>;
  nome: FormControl<string>;
  admiteConferencia: FormControl<boolean>;
  admitePontuacao: FormControl<boolean>;
  admiteEliminacao: FormControl<boolean>;
  exigeCorrecaoIndependente: FormControl<boolean>;
  descricao: FormControl<string>;
  /** Códigos dos conceitos admitidos: a API exige a lista a cada gravação, ainda que vazia. */
  conceitosAdmitidos: FormControl<readonly string[]>;
}

type ValoresDaEtapa = ReturnType<FormGroup<EtapaForm>['getRawValue']>;

const CAMPOS: ReadonlySet<string> = new Set<keyof EtapaForm>([
  'codigo',
  'nome',
  'admiteConferencia',
  'admitePontuacao',
  'admiteEliminacao',
  'exigeCorrecaoIndependente',
  'descricao',
  'conceitosAdmitidos',
]);

export function criarFormularioDeEtapa(): FormGroup<EtapaForm> {
  return new FormGroup<EtapaForm>({
    codigo: controleDeTexto(Validators.required, ...validadoresDoCodigo(80)),
    nome: controleDeTexto(obrigatorioNaoEmBranco, Validators.maxLength(200)),
    admiteConferencia: controleDeMarca(false),
    admitePontuacao: controleDeMarca(true),
    admiteEliminacao: controleDeMarca(true),
    exigeCorrecaoIndependente: controleDeMarca(false),
    descricao: controleDeTexto(Validators.maxLength(1000)),
    conceitosAdmitidos: new FormControl<readonly string[]>([], { nonNullable: true }),
  });
}

export function valoresEmBrancoDaEtapa(): ValoresDaEtapa {
  return {
    codigo: '',
    nome: '',
    admiteConferencia: false,
    admitePontuacao: true,
    admiteEliminacao: true,
    exigeCorrecaoIndependente: false,
    descricao: '',
    conceitosAdmitidos: [],
  };
}

export function valoresDaEtapa(tipo: TipoEtapaDto): ValoresDaEtapa {
  return {
    codigo: tipo.codigo,
    nome: tipo.nome,
    admiteConferencia: tipo.avaliacao.admiteConferencia,
    admitePontuacao: tipo.avaliacao.admitePontuacao,
    admiteEliminacao: tipo.avaliacao.admiteEliminacao,
    exigeCorrecaoIndependente: tipo.avaliacao.exigeCorrecaoIndependente,
    descricao: tipo.descricao ?? '',
    conceitosAdmitidos: tipo.avaliacao.conceitosAdmitidos.map((conceito) => conceito.codigo),
  };
}

export function controleDoCampoDoServidor(field: string): keyof EtapaForm | null {
  return controlNameFromBackendField<keyof EtapaForm>(field, CAMPOS);
}

function avaliacaoDoFormulario(valor: ValoresDaEtapa): AvaliacaoDasEtapasInput {
  return {
    admiteConferencia: valor.admiteConferencia,
    admitePontuacao: valor.admitePontuacao,
    admiteEliminacao: valor.admiteEliminacao,
    exigeCorrecaoIndependente: valor.exigeCorrecaoIndependente,
    conceitosAdmitidos: [...valor.conceitosAdmitidos],
  };
}

export function comandoDeCriacao(form: FormGroup<EtapaForm>): CriarTipoEtapaCommand {
  const valor = form.getRawValue();
  return {
    codigo: valor.codigo,
    nome: valor.nome.trim(),
    avaliacao: avaliacaoDoFormulario(valor),
    descricao: nullIfBlank(valor.descricao),
  };
}

export function comandoDeAtualizacao(
  id: string,
  form: FormGroup<EtapaForm>,
): AtualizarTipoEtapaCommand {
  const valor = form.getRawValue();
  return {
    id,
    nome: valor.nome.trim(),
    avaliacao: avaliacaoDoFormulario(valor),
    descricao: nullIfBlank(valor.descricao),
  };
}
