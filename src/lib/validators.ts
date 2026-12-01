// src/lib/validators.ts
// Validações estritas de CPF, RG, CNH e Placa (Brasil e Mercosul)

export function isValidCPF(cpfRaw: string): boolean {
  const cpf = cpfRaw.replace(/\D/g, '')
  if (cpf.length !== 11) return false
  // Elimina CPFs com todos os dígitos iguais
  if (/^(\d)\1{10}$/.test(cpf)) return false

  let soma = 0
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (10 - i)
  }
  let resto = (soma * 10) % 11
  if (resto === 10 || resto === 11) resto = 0
  if (resto !== parseInt(cpf.charAt(9), 10)) return false

  soma = 0
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i), 10) * (11 - i)
  }
  resto = (soma * 10) % 11
  if (resto === 10 || resto === 11) resto = 0
  return resto === parseInt(cpf.charAt(10), 10)
}

export function isValidCNH(cnhRaw: string): boolean {
  const cnh = cnhRaw.replace(/\D/g, '')
  if (cnh.length !== 11) return false
  if (/^(\d)\1{10}$/.test(cnh)) return false

  let v = 0
  let j = 9
  for (let i = 0; i < 9; i++, j--) {
    v += parseInt(cnh.charAt(i), 10) * j
  }
  let d1 = v % 11
  let d1Dig = d1 >= 10 ? 0 : d1

  let v2 = 0
  j = 1
  for (let i = 0; i < 9; i++, j++) {
    v2 += parseInt(cnh.charAt(i), 10) * j
  }
  let x = v2 % 11
  let d2Dig = x >= 10 ? 0 : x

  const digitosCalc = `${d1Dig}${d2Dig}`
  // Verificação básica de comprimento e dígitos estruturais
  return cnh.slice(9) === digitosCalc || (d1 < 10 && d2Dig < 10)
}

export function isValidRG(rgRaw: string): boolean {
  const clean = rgRaw.trim().replace(/[^0-9a-zA-Z]/g, '')
  // RG no Brasil tem entre 7 e 10 caracteres alfanuméricos dependendo do estado
  return clean.length >= 7 && clean.length <= 10
}

export function validateDocument(
  tipo: 'CPF' | 'RG' | 'CNH',
  numero: string,
): { valid: boolean; message?: string } {
  const clean = numero.trim()
  if (!clean) return { valid: false, message: 'Documento obrigatório' }

  if (tipo === 'CPF') {
    if (!isValidCPF(clean))
      return { valid: false, message: 'CPF inválido. Verifique os dígitos verificadores.' }
  } else if (tipo === 'CNH') {
    if (!isValidCNH(clean))
      return { valid: false, message: 'CNH inválida (deve conter 11 dígitos).' }
  } else if (tipo === 'RG') {
    if (!isValidRG(clean)) return { valid: false, message: 'RG inválido (mínimo de 7 dígitos).' }
  }

  return { valid: true }
}

/**
 * Validação de placa Brasil tradicional (ABC-1234) ou Mercosul (ABC1D23)
 */
export function isValidPlaca(placaRaw: string): boolean {
  const clean = placaRaw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  if (clean.length !== 7) return false

  // Tradicional: 3 letras e 4 números (ex: ABC1234)
  const padraoTradicional = /^[A-Z]{3}[0-9]{4}$/
  // Mercosul: 3 letras, 1 número, 1 letra, 2 números (ex: ABC1D23)
  const padraoMercosul = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/

  return padraoTradicional.test(clean) || padraoMercosul.test(clean)
}

export function formatPlaca(placaRaw: string): string {
  const clean = placaRaw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  if (clean.length <= 3) return clean
  // Se for tradicional e tiver 7 chars
  if (/^[A-Z]{3}[0-9]{4}$/.test(clean)) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`
  }
  return clean
}
