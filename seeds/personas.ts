// The invented people of the development seed. The local sign-in lists them; seeds/README.md says
// what each one shows. Never real people (public repository).
//
// The app's local sign-in route imports this file, so keep it free of imports: whatever it pulls in
// would join the production bundle too.
export type Persona = {
  id: string
  name: string
  email: string
  /** In Czech, shown on the local sign-in. */
  shows: string
}

export const PERSONAS = [
  {
    id: 'usr-full',
    name: 'Klára Ukázková',
    email: 'full@example.test',
    shows: 'Dva roky historie, všechny typy účtů a měny',
  },
  {
    id: 'usr-new',
    name: 'Nový Uživatel',
    email: 'new@example.test',
    shows: 'Prázdná aplikace a první kroky',
  },
  {
    id: 'usr-no-entries',
    name: 'Jana Čerstvá',
    email: 'no-entries@example.test',
    shows: 'První účet založený dnes, zatím bez transakcí',
  },
  {
    id: 'usr-first-days',
    name: 'Petr Začátečník',
    email: 'first-days@example.test',
    shows: 'Prvních pár dní, skoro žádná historie',
  },
  {
    id: 'usr-in-debt',
    name: 'Dana Dlužná',
    email: 'in-debt@example.test',
    shows: 'Záporné čisté jmění, měsíc začíná výplatou devátého',
  },
  {
    id: 'usr-edge',
    name: 'Okrajové Případy',
    email: 'edge@example.test',
    shows: 'Dlouhé názvy, velké a malé částky, data v budoucnu',
  },
] as const satisfies readonly Persona[]

export type PersonaId = (typeof PERSONAS)[number]['id']
