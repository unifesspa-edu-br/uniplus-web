import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import {
  AtualizarCursoCommand,
  AtualizarCursoCommandGrupoAreaEnem,
  CriarCursoCommand,
  CriarCursoCommandGrupoAreaEnem,
  CursoDto,
} from '@uniplus/shared-data/configuracao';
import { codigoExigidoDoContrato } from '@uniplus/shared-data/utils';
import { controlNameFromBackendField, obrigatorioNaoEmBranco } from '../../shared/formulario';
import { validadoresDoCodigo } from '../../shared/codigo-de-cadastro';

export interface CursoForm {
  codigo: FormControl<string>;
  nome: FormControl<string>;
  grau: FormControl<string>;
  nivelEnsino: FormControl<string>;
  grupoAreaEnem: FormControl<string>;
}

type ValoresDoCurso = ReturnType<FormGroup<CursoForm>['getRawValue']>;

export const CURSO_EM_BRANCO: ValoresDoCurso = {
  codigo: '',
  nome: '',
  grau: '',
  nivelEnsino: '',
  grupoAreaEnem: '',
};

const CONTROLES_DO_SERVIDOR: ReadonlySet<string> = new Set<keyof CursoForm>([
  'codigo',
  'nome',
  'grau',
  'nivelEnsino',
  'grupoAreaEnem',
]);

function obrigatorio(maximo: number): FormControl<string> {
  return new FormControl('', {
    nonNullable: true,
    validators: [obrigatorioNaoEmBranco, Validators.maxLength(maximo)],
  });
}

/** O grupo em branco vale ("sem grupo"); o preenchido precisa ser um que o contrato conhece. */
function grupoDoContrato(controle: AbstractControl<string>): ValidationErrors | null {
  const grupo = controle.value;
  const conhecido = Object.values<string>(CriarCursoCommandGrupoAreaEnem).includes(grupo);
  return grupo.trim() === '' || conhecido ? null : { grupoForaDoContrato: true };
}

export function criarFormularioDeCurso(): FormGroup<CursoForm> {
  return new FormGroup<CursoForm>({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, ...validadoresDoCodigo(60)],
    }),
    nome: obrigatorio(200),
    grau: obrigatorio(60),
    nivelEnsino: obrigatorio(60),
    grupoAreaEnem: new FormControl('', { nonNullable: true, validators: [grupoDoContrato] }),
  });
}

export function valoresDoCurso(curso: CursoDto): ValoresDoCurso {
  return {
    codigo: curso.codigo,
    nome: curso.nome,
    grau: curso.grau,
    nivelEnsino: curso.nivelEnsino,
    grupoAreaEnem: curso.grupoAreaEnem?.codigo ?? '',
  };
}

/** O controle do formulário que corresponde ao campo recusado pelo servidor, se houver. */
export function controleDoCampoDoServidor(field: string): keyof CursoForm | null {
  return controlNameFromBackendField<keyof CursoForm>(field, CONTROLES_DO_SERVIDOR);
}

/**
 * O grupo de área do ENEM vem do vocabulário que a própria API publica; o contrato o declara como
 * enumeração fechada e aceita nulo para "sem grupo". O grupo em branco é nulo; um código fora do
 * contrato é defeito do código, não da pessoa, e interrompe a montagem.
 */
function grupoAreaEnemDoComando<E extends Record<string, string>>(
  contrato: E,
  valor: string,
): E[keyof E] | null {
  return valor.trim() === ''
    ? null
    : codigoExigidoDoContrato(contrato, valor, 'o grupo de área do Enem');
}

/**
 * O tipo gerado do pedido ainda não lista o nulo do grupo: sem grupo, o campo sai do pedido, que
 * o contrato aceita como ausente.
 */
function semGrupoOuComEle<T>(grupo: T | null): { readonly grupoAreaEnem?: T } {
  return grupo === null ? {} : { grupoAreaEnem: grupo };
}

function camposComuns(valores: ValoresDoCurso) {
  return {
    codigo: valores.codigo,
    nome: valores.nome.trim(),
    grau: valores.grau.trim(),
    nivelEnsino: valores.nivelEnsino.trim(),
  };
}

export function comandoDeCriacao(valores: ValoresDoCurso): CriarCursoCommand {
  return {
    ...camposComuns(valores),
    ...semGrupoOuComEle(
      grupoAreaEnemDoComando(CriarCursoCommandGrupoAreaEnem, valores.grupoAreaEnem),
    ),
  };
}

export function comandoDeAtualizacao(id: string, valores: ValoresDoCurso): AtualizarCursoCommand {
  return {
    ...camposComuns(valores),
    id,
    ...semGrupoOuComEle(
      grupoAreaEnemDoComando(AtualizarCursoCommandGrupoAreaEnem, valores.grupoAreaEnem),
    ),
  };
}
