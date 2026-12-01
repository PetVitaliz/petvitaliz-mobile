export function cpfError(cpf: string): string | null {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) {
    return 'CPF incompleto.';
  }
  if (/^(\d)\1{10}$/.test(digits)) {
    return 'Este CPF é inválido.';
  }
  const checkDigit = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) {
      sum += Number(digits[i]) * (length + 1 - i);
    }
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  if (checkDigit(9) !== Number(digits[9]) || checkDigit(10) !== Number(digits[10])) {
    return 'Este CPF é inválido.';
  }
  return null;
}
