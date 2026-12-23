import type { OrderedAccount } from './ChangeOrder.tsx'

/** Only what the sheet shows goes to the browser, not the whole account. */
export const orderedAccount = ({
  account: { id, name, icon, color, picture },
}: {
  account: OrderedAccount
}): OrderedAccount => ({ id, name, icon, color, picture })
