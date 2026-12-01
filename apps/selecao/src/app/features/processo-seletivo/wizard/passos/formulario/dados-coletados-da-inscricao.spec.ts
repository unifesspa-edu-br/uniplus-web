import { describe, expect, it } from 'vitest';

import { dadosCitadosPelasExigencias } from './dados-coletados-da-inscricao';
import {
  ID_TITULO,
  ID_RESERVISTA,
  exigenciaCom,
  rascunhoCom,
} from './formulario-de-inscricao.testing';

describe('os dados que as exigências citam', () => {
  it('reúne os dados de todas as condições, de todas as exigências', () => {
    const citados = dadosCitadosPelasExigencias(
      rascunhoCom(
        exigenciaCom(ID_TITULO, [
          { dado: 'NACIONALIDADE', operador: 'DIFERENTE', valor: '"ESTRANGEIRO"' },
          { dado: 'SEXO', operador: 'DIFERENTE', valor: '"FEMININO"' },
        ]),
        exigenciaCom(ID_RESERVISTA, [{ dado: 'SEXO', operador: 'IGUAL', valor: '"MASCULINO"' }]),
      ),
    );

    expect([...citados].sort()).toEqual(['NACIONALIDADE', 'SEXO']);
  });
});
