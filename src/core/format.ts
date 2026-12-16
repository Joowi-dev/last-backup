// Números para los textos en pantalla, con coma decimal.

/** Como mucho `digits` decimales. Con `fixed`, siempre todos, para que una cuenta atrás no baile. */
export function decimal(value: number, digits = 2, fixed = false): string {
  const text = value.toFixed(digits);
  return (fixed ? text : String(Number(text))).replace('.', ',');
}
