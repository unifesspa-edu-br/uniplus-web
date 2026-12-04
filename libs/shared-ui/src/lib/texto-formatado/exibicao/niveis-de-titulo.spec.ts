import { lerTexto } from '../leitura/ler-texto';
import { niveisDeTitulo } from './niveis-de-titulo';

it.each([
  ['## Dois\n\n### Tres', [4, 5]],
  ['# Um\n\n### Tres', [4, 5]],
  ['# Um\n\n## Dois\n\n### Tres', [4, 5, 6]],
])('ordena os niveis usados em %s', (texto, esperado) => {
  const blocos = lerTexto(texto).blocos;
  expect(niveisDeTitulo(blocos, 4).filter(Boolean)).toEqual(esperado);
});

it('considera titulos dentro de listas e destaques', () => {
  const blocos = lerTexto('- ### Tres\n\n> [!INFORMACAO]\n> # Um').blocos;
  expect(niveisDeTitulo(blocos, 4).filter(Boolean)).toEqual([4, 5]);
});

it('nao altera blocos sem titulo', () => {
  const blocos = lerTexto('Texto\n\n- Item').blocos;
  const copia = structuredClone(blocos);
  expect(niveisDeTitulo(blocos, 4)).toEqual([]);
  expect(blocos).toEqual(copia);
});
