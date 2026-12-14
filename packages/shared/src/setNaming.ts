export function setNameError(input: string, optional = false): string {
  const name = input.trim();
  if (optional && !name) return "";
  if (Array.from(input).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || (code >= 127 && code <= 159);
  })) return "Set name cannot contain control characters.";
  if (!name && !optional) return "Enter a set name.";
  if (name.length > 150) return "Set name must be at most 150 characters.";
  return "";
}

export function generationName(input: string, optional: boolean): { name?: string } {
  const error = setNameError(input, optional);
  if (error) throw new Error(error);
  const name = input.trim();
  return optional && !name ? {} : { name };
}
