/**
 * Takes the `pattern` off Subfloor's number input. Safari guesses which fields want a verification
 * code, and takes any whose pattern accepts "1234" but no letters for one, whatever `autocomplete`
 * says: the iPhone's keyboard then offers a saved code as the amount (MON-109). Nothing is lost:
 * Subfloor's script checks the number itself and gives the browser the message.
 */
export function withoutPattern(input: HTMLInputElement | null) {
  input?.removeAttribute('pattern')
}
