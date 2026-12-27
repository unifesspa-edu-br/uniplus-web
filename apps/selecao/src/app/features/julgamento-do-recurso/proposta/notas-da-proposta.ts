import {
  FormArray,
  FormControl,
  FormGroup,
  Validators,
  type ValidationErrors,
} from '@angular/forms';
import type {
  JulgamentoDeRecursoParaABancaDto,
  NotaDaProposta,
} from '@uniplus/shared-data/selecao';

export const AREAS = [
  { codigo: 'REDACAO', nome: 'Redação' },
  { codigo: 'CIENCIAS_DA_NATUREZA', nome: 'Ciências da Natureza' },
  { codigo: 'CIENCIAS_HUMANAS', nome: 'Ciências Humanas' },
  { codigo: 'LINGUAGENS', nome: 'Linguagens' },
  { codigo: 'MATEMATICA', nome: 'Matemática' },
] as const;

export function rotuloDaArea(codigo: string): string {
  return AREAS.find((area) => area.codigo === codigo)?.nome ?? codigo;
}

export function notaValida(valor: string): boolean {
  return /^\d+(?:[,.]\d{1,4})?$/.test(valor) && Number(valor.replace(',', '.')) <= 1000;
}

export function novaNota() {
  return new FormGroup({
    edicaoCodigo: new FormControl('', { nonNullable: true, validators: Validators.required }),
    areaCodigo: new FormControl('', { nonNullable: true, validators: Validators.required }),
    situacao: new FormControl<'PRESENTE' | 'AUSENTE'>('PRESENTE', { nonNullable: true }),
    nota: new FormControl('', {
      nonNullable: true,
      validators: (campo): ValidationErrors | null =>
        notaValida(campo.value) ? null : { nota: true },
    }),
  });
}

export type LinhaDeNota = ReturnType<typeof novaNota>;
export type NotasDaProposta = FormArray<LinhaDeNota>;

export function edicoesComAreasCompletas(
  linhas: NotasDaProposta,
  edicoes: NonNullable<JulgamentoDeRecursoParaABancaDto['edicoesDoEnemQueAceitamNota']>,
): boolean {
  return edicoes.every((edicao) => {
    const preenchidas = linhas.controls.filter(
      (linha) => linha.controls.edicaoCodigo.value === edicao.codigo,
    );
    return (
      !edicao.exigeAsCincoAreas ||
      !preenchidas.length ||
      totalDeAreasPreenchidas(linhas, edicao.codigo) === 5
    );
  });
}

export function textosDasNotas(linhas: NotasDaProposta): string[] {
  return linhas
    .getRawValue()
    .filter(
      (linha) =>
        linha.edicaoCodigo || linha.areaCodigo || linha.nota || linha.situacao === 'AUSENTE',
    )
    .map(textoDaNota);
}

function textoDaNota(linha: ReturnType<LinhaDeNota['getRawValue']>): string {
  return [
    linha.edicaoCodigo,
    rotuloDaArea(linha.areaCodigo),
    linha.situacao === 'PRESENTE' ? 'Presente' : 'Ausente',
    linha.nota,
  ]
    .filter(Boolean)
    .join(' — ');
}

export function totalDeAreasPreenchidas(linhas: NotasDaProposta, edicaoCodigo: string): number {
  const areas = linhas.controls
    .filter((linha) => linha.controls.edicaoCodigo.value === edicaoCodigo)
    .map((linha) => linha.controls.areaCodigo.value)
    .filter(Boolean);
  return new Set(areas).size;
}

export function linhasParaPedido(
  linhas: NotasDaProposta,
  edicoes?: readonly string[],
): readonly LinhaDeNota[] {
  return linhas.controls.filter(
    (linha) => !edicoes || edicoes.includes(linha.controls.edicaoCodigo.value),
  );
}

export function haAreaRepetida(linhas: NotasDaProposta, indice: number): boolean {
  const { edicaoCodigo, areaCodigo } = linhas.at(indice).getRawValue();
  return (
    !!edicaoCodigo &&
    !!areaCodigo &&
    linhas.controls.some(
      (linha, outro) =>
        outro !== indice &&
        linha.controls.edicaoCodigo.value === edicaoCodigo &&
        linha.controls.areaCodigo.value === areaCodigo,
    )
  );
}

export function notasParaPedido(
  linhas: NotasDaProposta,
  edicoes?: readonly string[],
): readonly NotaDaProposta[] {
  return linhasParaPedido(linhas, edicoes).map((linha) => {
    const valor = linha.getRawValue();
    return {
      ...valor,
      nota: Number(valor.nota.replace(',', '.')),
    };
  });
}

export function mesmaNota(linha: LinhaDeNota, nota: NotaDaProposta): boolean {
  const valor = linha.getRawValue();
  return (
    nota.edicaoCodigo === valor.edicaoCodigo &&
    nota.areaCodigo === valor.areaCodigo &&
    nota.situacao === valor.situacao &&
    nota.nota === Number(valor.nota.replace(',', '.'))
  );
}
