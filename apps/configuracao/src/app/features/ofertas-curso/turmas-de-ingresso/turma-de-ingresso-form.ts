import { FormControl, FormGroup, Validators } from '@angular/forms';
import { DadosDaTurmaDeIngresso, TurmaDeIngressoDto } from '@uniplus/shared-data/configuracao';
import {
  ateCaracteres,
  controlNameFromBackendField,
  controleDeTexto,
  mensagemDeErroDoControle,
  obrigatorioNaoEmBranco,
} from '../../../shared/formulario';

/** O calendário do sistema acadêmico divide o ano em quatro períodos de ingresso. */
export const PERIODOS_DE_INGRESSO = [
  { valor: 1, rotulo: '1 — período intervalar' },
  { valor: 2, rotulo: '2 — semestre regular' },
  { valor: 3, rotulo: '3 — período intervalar' },
  { valor: 4, rotulo: '4 — semestre regular' },
] as const;

export function rotuloDoPeriodoDeIngresso(periodo: number): string {
  return PERIODOS_DE_INGRESSO.find((item) => item.valor === periodo)?.rotulo ?? String(periodo);
}

/** Os campos como a pessoa os digita; os numéricos só viram número no envio. */
export interface TurmaForm {
  numero: FormControl<string>;
  nome: FormControl<string>;
  anoDeIngresso: FormControl<string>;
  periodoDeIngresso: FormControl<string>;
  totalDeVagas: FormControl<string>;
  identificadorDoCurriculoNoSistemaAcademico: FormControl<string>;
}

export type CampoDaTurma = keyof TurmaForm;
export type ValoresDaTurma = ReturnType<FormGroup<TurmaForm>['getRawValue']>;

const SOMENTE_DIGITOS = /^\d+$/;

const FORMATOS: Readonly<Partial<Record<CampoDaTurma, string>>> = {
  numero: 'Informe um número inteiro de 1 a 99.',
  anoDeIngresso: 'Informe um ano de 2000 a 2100.',
  periodoDeIngresso: 'Selecione um dos quatro períodos.',
  totalDeVagas: 'Informe um número inteiro de vagas, no mínimo 1.',
};

function controleDeInteiro(minimo: number, maximo?: number): FormControl<string> {
  const limiteSuperior = maximo === undefined ? [] : [Validators.max(maximo)];
  return controleDeTexto(
    Validators.required,
    Validators.pattern(SOMENTE_DIGITOS),
    Validators.min(minimo),
    ...limiteSuperior,
  );
}

export function criarFormularioDeTurma(): FormGroup<TurmaForm> {
  return new FormGroup<TurmaForm>({
    numero: controleDeInteiro(1, 99),
    nome: controleDeTexto(obrigatorioNaoEmBranco, ateCaracteres(200)),
    anoDeIngresso: controleDeInteiro(2000, 2100),
    periodoDeIngresso: controleDeInteiro(1, 4),
    totalDeVagas: controleDeInteiro(1),
    identificadorDoCurriculoNoSistemaAcademico: controleDeTexto(
      obrigatorioNaoEmBranco,
      ateCaracteres(50),
    ),
  });
}

export function valoresEmBrancoDaTurma(): ValoresDaTurma {
  return {
    numero: '',
    nome: '',
    anoDeIngresso: '',
    periodoDeIngresso: '',
    totalDeVagas: '',
    identificadorDoCurriculoNoSistemaAcademico: '',
  };
}

export function valoresDaTurma(turma: TurmaDeIngressoDto): ValoresDaTurma {
  return {
    numero: String(turma.numero),
    nome: turma.nome,
    anoDeIngresso: String(turma.anoDeIngresso),
    periodoDeIngresso: String(turma.periodoDeIngresso),
    totalDeVagas: String(turma.totalDeVagas),
    identificadorDoCurriculoNoSistemaAcademico: turma.identificadorDoCurriculoNoSistemaAcademico,
  };
}

/** `null` enquanto algum campo numérico não é um inteiro: não há o que enviar. */
export function dadosDaTurma(valores: ValoresDaTurma): DadosDaTurmaDeIngresso | null {
  const { numero, anoDeIngresso, periodoDeIngresso, totalDeVagas } = valores;
  const inteiros = [numero, anoDeIngresso, periodoDeIngresso, totalDeVagas];
  if (!inteiros.every((valor) => SOMENTE_DIGITOS.test(valor))) return null;
  return {
    numero: Number(numero),
    nome: valores.nome.trim(),
    anoDeIngresso: Number(anoDeIngresso),
    periodoDeIngresso: Number(periodoDeIngresso),
    totalDeVagas: Number(totalDeVagas),
    identificadorDoCurriculoNoSistemaAcademico:
      valores.identificadorDoCurriculoNoSistemaAcademico.trim(),
  };
}

export function controleDoCampoDaTurma(campo: string): CampoDaTurma | null {
  const campos: ReadonlySet<string> = new Set(Object.keys(valoresEmBrancoDaTurma()));
  return controlNameFromBackendField<CampoDaTurma>(campo, campos);
}

/** A mensagem do campo; o número fora do formato ou do intervalo diz o que se espera. */
export function erroDoCampoDaTurma(form: FormGroup<TurmaForm>, campo: CampoDaTurma): string | null {
  const controle = form.controls[campo];
  const mensagem = mensagemDeErroDoControle(controle);
  const foraDoFormato = ['pattern', 'min', 'max'].some((erro) => controle.hasError(erro));
  return mensagem !== null && foraDoFormato ? (FORMATOS[campo] ?? mensagem) : mensagem;
}

/** O que a soma das turmas pode alcançar, conforme as vagas anuais autorizadas da oferta. */
export function dicaDoTotalDeVagas(vagasAnuais: number | null): string {
  if (vagasAnuais === null) {
    return 'A oferta não informa vagas anuais autorizadas; a soma não tem limite.';
  }
  if (vagasAnuais === 0) {
    return 'A oferta tem zero vagas anuais autorizadas; nenhuma turma cabe.';
  }
  return `A soma das turmas do mesmo ano não pode passar de ${vagasAnuais}, as vagas anuais autorizadas da oferta.`;
}
