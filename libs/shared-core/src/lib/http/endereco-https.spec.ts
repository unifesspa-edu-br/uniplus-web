import { describe, expect, it } from 'vitest';

import { enderecoHttps } from './endereco-https';

describe('enderecoHttps', () => {
  it.each(['https://salas.example.org/entrevista', 'HTTPS://salas.example.org/sala?id=1#entrada'])(
    'devolve como veio o endereço %s',
    (endereco) => {
      expect(enderecoHttps(endereco)).toBe(endereco);
    },
  );

  it.each([
    ['está sem as barras, e num href abriria rota da própria aplicação', 'https:sala'],
    ['tem uma barra só', 'https:/salas.example.org'],
    ['não tem servidor', 'https://'],
    ['não é uma URL válida', 'https://salas example org'],
    ['usa http', 'http://salas.example.org'],
    ['usa outro esquema', 'javascript:alert(1)'],
    ['é um caminho relativo', '/sala'],
    ['começa com espaço', ' https://salas.example.org'],
    ['é vazio', ''],
  ])('recusa o texto que %s', (_motivo, texto) => {
    expect(enderecoHttps(texto)).toBeNull();
  });

  it('sem texto, não há endereço', () => {
    expect(enderecoHttps(null)).toBeNull();
  });
});
