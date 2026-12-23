import {
  devSignInAllowed,
  isOwnFormPost,
  SESSION_COOKIE,
  signedSessionValue,
} from '@/server/auth/dev-sign-in.ts'
import { readServerEnv } from '@/server/env.ts'
import { PERSONAS } from '../../../../../seeds/personas.ts'
import { getAuth } from '@/app/_lib/auth.ts'

// Local development only (seeds/README.md): signs in as a person from the development seed.
// Production builds always answer 404: NODE_ENV is fixed at build time, and the rest of
// devSignInAllowed() has to hold as well.
const notFound = () => new Response('Not found', { status: 404 })

export async function GET(request: Request) {
  if (process.env.NODE_ENV === 'production') return notFound()
  if (!devSignInAllowed(process.env, request.headers.get('host')))
    return notFound()
  const people = PERSONAS.map(
    (p) =>
      `<li><button name="id" value="${p.id}">${p.name}</button> ${p.shows}</li>`,
  ).join('')
  return new Response(
    `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ukázková data</title>
<style>:root{color-scheme:light dark;font:16px/1.5 system-ui}body{max-width:36rem;margin:2rem auto;padding:0 1rem}ul{padding:0;list-style:none}li{margin:.75rem 0}button{font:inherit;padding:.5rem 1rem;margin-right:.5rem}</style>
<h1>Ukázková data</h1><p>Jen vývoj. Vyberte, za koho se přihlásit.</p><form method="post"><ul>${people}</ul></form></html>`,
    {
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-store',
      },
    },
  )
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') return notFound()
  if (!devSignInAllowed(process.env, request.headers.get('host')))
    return notFound()
  if (!isOwnFormPost(request.headers))
    return new Response('Forbidden', { status: 403 })
  const id = (await request.formData()).get('id')
  const person = PERSONAS.find((p) => p.id === id)
  const auth = getAuth()
  const { internalAdapter } = await auth.$context
  if (!person || !(await internalAdapter.findUserById(person.id))) {
    return new Response('This person is not seeded. Run `pnpm db:reset`.', {
      status: 400,
    })
  }
  const value = await signedSessionValue(
    auth,
    readServerEnv().authSecret,
    person.id,
  )
  return new Response(null, {
    status: 303,
    headers: {
      location: '/',
      'set-cookie': `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax`,
    },
  })
}
