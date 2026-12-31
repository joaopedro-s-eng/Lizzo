// Os limites são os mesmos no terminal, nos formulários e no servidor.
export const passwordMinLength = 6;
export const passwordMaxLength = 128;
export const passwordRange = `${passwordMinLength} a ${passwordMaxLength} caracteres`;

export const passwordHint = `Use de ${passwordRange}. A senha não pode conter apenas espaços.`;

/** @param {string} value */
export function validNewPassword(value) {
  // Valide sem remover espaços ou alterar o texto que será gravado como hash.
  return (
    value.length >= passwordMinLength &&
    value.length <= passwordMaxLength &&
    /\S/u.test(value)
  );
}
