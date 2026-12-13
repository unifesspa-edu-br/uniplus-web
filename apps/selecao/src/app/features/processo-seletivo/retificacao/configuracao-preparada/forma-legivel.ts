const LISTAS = new Set([
  'fases',
  'etapas',
  'formularios',
  'exigencias',
  'regrasDeComprovacao',
  'motivosDeDecisao',
  'bancasRequeridas',
  'bancas',
  'itensDeAvaliacao',
  'escalaDeAtendimento',
  'itens',
  'publicacoesPrevistas',
  'procedimentosDeRecurso',
]);
const OBJETOS = new Set(['cronograma', 'documentosExigidos', 'identificacao', 'regraRecurso']);

function formaDosCampos(valor: unknown): boolean {
  if (Array.isArray(valor)) return valor.every(formaDosCampos);
  if (valor === null || typeof valor !== 'object') return true;
  return Object.entries(valor).every(([nome, filho]) => {
    if (
      LISTAS.has(nome) &&
      (!Array.isArray(filho) ||
        filho.some((item) => item === null || typeof item !== 'object' || Array.isArray(item)))
    )
      return false;
    if (OBJETOS.has(nome) && (filho === null || typeof filho !== 'object' || Array.isArray(filho)))
      return false;
    return formaDosCampos(filho);
  });
}

export function formaLegivel(valor: unknown): boolean {
  return (
    valor !== null && typeof valor === 'object' && !Array.isArray(valor) && formaDosCampos(valor)
  );
}
