import { lerTexto } from '../leitura/ler-texto';
import { niveisDeTitulo } from './niveis-de-titulo';

it.each([
  ['## Dois\n\n### Tres', [4, 5]],
  ['# Um\n\n### Tres', [4, 5]],
  ['# Um\n\n## Dois\n\n### Tres', [4, 5, 6]],
  ['### A\n\n## B', [4, 4]],
  ['# A\n\n### B\n\n## C', [4, 5, 5]],
  ['## A\n\n### B\n\n# C\n\n## D', [4, 5, 4, 5]],
])('mapeia os niveis em ordem em %s', (texto, esperado) => {
  const blocos = lerTexto(texto).blocos;
  expect([...niveisDeTitulo(blocos, 4).values()]).toEqual(esperado);
});

it('considera titulos dentro de listas e destaques', () => {
  const blocos = lerTexto('- ### Tres\n\n> [!INFORMACAO]\n> # Um').blocos;
  expect([...niveisDeTitulo(blocos, 4).values()]).toEqual([4, 4]);
});

it('nao altera blocos sem titulo', () => {
  const blocos = lerTexto('Texto\n\n- Item').blocos;
  const copia = structuredClone(blocos);
  expect(niveisDeTitulo(blocos, 4).size).toBe(0);
  expect(blocos).toEqual(copia);
});
