export function aguardarLiberacao() {
  let liberar!: () => void;
  const espera = new Promise<void>((resolver) => (liberar = resolver));
  return { espera, liberar };
}
