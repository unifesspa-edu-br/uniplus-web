import { describe, expect, it } from 'vitest';
import { textoDaRecusaOuTitulo, textoDasCausas, textoDasCausasOuTitulo } from './texto-das-causas';

describe('textoDasCausas', () => {
  it('junta as mensagens na ordem recebida, sem repetir o mesmo texto', () => {
    const texto = textoDasCausas([
      { message: 'Primeira.' },
      { message: 'Segunda.' },
      { message: 'Primeira.' },
    ]);

    expect(texto).toBe('Primeira. Segunda.');
  });

  it('devolve null sem causas', () => {
    expect(textoDasCausas([])).toBeNull();
    expect(textoDasCausas(undefined)).toBeNull();
  });
});

describe('textoDasCausasOuTitulo', () => {
  it('usa as causas quando o problema as traz', () => {
    const problema = { errors: [{ code: 'uniplus.x.y', message: 'Causa da API.' }] };

    expect(textoDasCausasOuTitulo(problema, 'Título.')).toBe('Causa da API.');
  });

  it('usa o título quando o problema não traz causas', () => {
    expect(textoDasCausasOuTitulo({}, 'Título.')).toBe('Título.');
    expect(textoDasCausasOuTitulo({ errors: [] }, 'Título.')).toBe('Título.');
  });
});

describe('textoDaRecusaOuTitulo', () => {
  const causa = [{ code: 'uniplus.x.y', message: 'Causa da API.' }];

  it('mostra o título na falha do servidor, mesmo com causa', () => {
    expect(textoDaRecusaOuTitulo({ status: 500, errors: causa }, 'Título.')).toBe('Título.');
  });

  it('mostra a causa na recusa 422', () => {
    expect(textoDaRecusaOuTitulo({ status: 422, errors: causa }, 'Título.')).toBe('Causa da API.');
  });

  it('mostra o título no 409 sem causa', () => {
    expect(textoDaRecusaOuTitulo({ status: 409 }, 'Título.')).toBe('Título.');
  });
});
