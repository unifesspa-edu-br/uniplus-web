import { FormArray } from '@angular/forms';
import {
  haAreaRepetida,
  notaValida,
  notasParaPedido,
  novaNota,
  totalDeAreasPreenchidas,
} from './notas-da-proposta';

describe('Notas da proposta', () => {
  it.each(['0', '1000', '652,1234', '652.3'])('aceita a nota %s', (nota) => {
    expect(notaValida(nota)).toBe(true);
  });

  it.each(['', '-1', '1000,1', '1,12345', '1,2.3'])('recusa a nota %s', (nota) => {
    expect(notaValida(nota)).toBe(false);
  });

  it('identifica área repetida somente na mesma edição', () => {
    const primeira = novaNota();
    const segunda = novaNota();
    primeira.patchValue({ edicaoCodigo: '2025', areaCodigo: 'REDACAO', nota: '652,3' });
    segunda.patchValue({ edicaoCodigo: '2025', areaCodigo: 'REDACAO', nota: '0' });
    const linhas = new FormArray([primeira, segunda]);
    expect(haAreaRepetida(linhas, 1)).toBe(true);
    segunda.controls.edicaoCodigo.setValue('2024');
    expect(haAreaRepetida(linhas, 1)).toBe(false);
    expect(notasParaPedido(linhas)[0].nota).toBe(652.3);
  });

  it('conta apenas áreas distintas preenchidas da edição', () => {
    const linhas = new FormArray(
      ['REDACAO', 'REDACAO', '', 'MATEMATICA'].map((areaCodigo) => {
        const linha = novaNota();
        linha.patchValue({ edicaoCodigo: '2025', areaCodigo });
        return linha;
      }),
    );
    const outraEdicao = novaNota();
    outraEdicao.patchValue({ edicaoCodigo: '2024', areaCodigo: 'LINGUAGENS' });
    linhas.push(outraEdicao);
    expect(totalDeAreasPreenchidas(linhas, '2025')).toBe(2);
    expect(totalDeAreasPreenchidas(linhas, '2024')).toBe(1);
  });
});
