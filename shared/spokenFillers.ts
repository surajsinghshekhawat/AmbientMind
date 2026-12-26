/** Strip wake leftovers and spoken fillers so “Okay, open VS Code” still matches. */
export function stripSpokenFillers(text: string): string {
  let line = text.trim()
  const prefix =
    /^(?:please\s+|hey\s+(?:freefall|ambi|amby)[,\s]+|(?:freefall|ambi|amby)[,\s]+|can you\s+|could you\s+|okay[,.\s]+|ok[,.\s]+|oh[,.\s]+|uh[,.\s]+|um[,.\s]+)+/i
  while (prefix.test(line)) line = line.replace(prefix, '').trim()
  return line.replace(/,?\splease[.!]*$/i, '').trim()
}
