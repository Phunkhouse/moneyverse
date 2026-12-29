// The English texts (R-25, ADR 0016), in British English and in the mockups' words
// (docs/design/mockups/). The shape comes from the Czech list, so a missing text fails the type
// check. Months and days arrive formatted and keep their capital letter.
import { formatsFor } from '../format.ts'
import type { Messages } from './index.ts'

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
function ordinal(n: number) {
  const last = n % 100 >= 11 && n % 100 <= 13 ? 0 : n % 10
  return `${n}${['th', 'st', 'nd', 'rd'][last] ?? 'th'}`
}

type Counting = {
  /** 1 account, 0 or 2+ accounts. */
  count: (n: number, one: string, many?: string) => string
  entries: (n: number) => string
  /** An amount as people may type it. */
  example: string
}

const texts = ({ count, entries, example }: Counting): Messages => ({
  app: {
    name: 'moneyverse',
    description: 'Personal finance manager',
  },
  shell: {
    skipToContent: 'Skip to content',
  },
  nav: {
    label: 'Main navigation',
    /** The logo, which leads to Overview. */
    home: 'moneyverse, Overview',
    overview: 'Overview',
    transactions: 'Transactions',
    accounts: 'Accounts',
    add: 'Add transaction',
    plan: 'Plan',
    charts: 'Charts',
    settings: 'Settings',
  },
  theme: {
    label: 'Appearance',
    system: 'System',
    light: 'Light',
    dark: 'Dark',
    intro: 'System follows your phone or computer.',
  },
  settings: {
    title: 'Settings',
    backTo: 'Back to Settings',
    look: 'Look',
    language: 'Language',
    hideNumbers: 'Hide numbers',
    languageIntro: 'Dates and numbers change with it.',
    numberFormat: 'Number format',
    numberFormats: {
      space: 'A space between thousands',
      comma: 'A comma between thousands',
    },
    languages: { en: 'English', cs: 'Čeština' },
    money: 'Money',
    currency: 'Currency for totals',
    currencies: { CZK: 'Koruna', EUR: 'Euro', USD: 'Dollar' },
    currencyIntro:
      'Totals, budgets and charts use it. You still set budgets in CZK.',
    oneTotal: 'One total',
    currencyNoRate:
      'There is no ČNB exchange rate yet, so totals stay in CZK for now.',
    currencySaved: (name) => `Currency for totals: ${name}`,
    manage: 'Manage',
    account: 'Sign-in',
    signedIn: 'Signed in',
    version: (number) => `Version ${number}`,
  },
  devices: {
    title: 'Devices and passkeys',
    intro:
      'Where you’re signed in, and the passkeys that sign you in. If you lose a device, sign it out and remove its passkey.',
    signedIn: 'Signed-in devices',
    thisDevice: 'This device',
    unknown: 'Unknown device',
    lastUsed: (day) => `Last used ${day}`,
    signOut: 'Sign out',
    signOutOne: (name) => `Sign out: ${name}`,
    signOutOthers: 'Sign out all others',
    signedOut: (name) => `Signed out: ${name}`,
    othersSignedOut: 'All other devices are signed out.',
    keptNames:
      'A device you sign out here may still hold the names of accounts and categories, past descriptions and unsent entries, stored for use without a connection.',
    passkeys: 'Passkeys',
    passkey: 'Passkey',
    added: (day) => `Added ${day}`,
    remove: 'Remove',
    removeOne: (name, detail) => `Remove: ${name}${detail && `, ${detail}`}`,
    passkeysHint:
      'A passkey can be on several devices when a password manager shares it.',
    onlyPasskeyHint:
      'You can’t remove your only passkey, as you couldn’t sign in again. An invitation for a new device adds another.',
    removeTitle: 'Remove this passkey?',
    removeBody:
      'Nobody will be able to sign in with it. This can’t be undone. Sign out devices that are signed in separately.',
    removeConfirm: 'Remove passkey',
    removed: 'The passkey is removed.',
    lastPasskey:
      'The passkey wasn’t removed: it’s the only one, or it’s already gone.',
    failed: 'That didn’t work. Check your connection and try again.',
  },
  dateField: {
    open: 'Pick a date',
    close: 'Close',
    previous: 'Previous month',
    next: 'Next month',
    today: 'Today',
    clear: 'Clear',
    invalid: 'Enter a date such as {example}.',
  },
  common: {
    loading: 'Loading…',
    clearSearch: 'Clear search',
    chooseFile: 'Choose file',
    noFileChosen: 'No file chosen',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    archive: 'Archive',
    unarchive: 'Restore',
    archived: 'Archived',
  },
  money: {
    estimated:
      'Converted at the last known ČNB rate; there is no rate for this day yet.',
    missingRate:
      'An account in a foreign currency can’t be converted yet, because its ČNB rate is missing. The total leaves it out.',
  },
  forms: {
    invalid: 'Check what you entered.',
    notFound: 'This entry no longer exists. Reload the page.',
    failed: 'Saving failed. Try again.',
    nameRequired: 'Enter a name (up to 80 characters).',
    amountInvalid: `Enter an amount such as ${example}.`,
    amountRange: 'Enter an amount from {min} to {max}.',
    countRange: (min, max) => `Enter a whole number from ${min} to ${max}.`,
    dateInvalid: 'Enter a valid date from 1970 to 2099.',
    debtPositive: 'Enter the debt as a positive number.',
  },
  quickAdd: {
    newTitle: 'New transaction',
    editTitle: 'Edit transaction',
    kind: 'Type',
    expense: 'Expense',
    income: 'Income',
    transfer: 'Transfer',
    amount: 'Amount',
    backspace: 'Delete digit',
    decimal: 'Decimal point',
    category: 'Category',
    /** Over the search while no category is chosen: it finds past descriptions too. */
    whatOrCategory: 'What',
    search: 'Search descriptions and categories',
    searchHint: {
      expense: 'Search, e.g. Albert',
      income: 'Search, e.g. Salary',
    },
    change: 'Change',
    /** Under a category that came with a past description. */
    lastUsedWith: (what) => `Last used with ${what}`,
    descriptions: 'Descriptions',
    categories: 'Categories',
    recentDescriptions: 'Recent descriptions',
    recentCategories: 'Recent categories',
    allCategories: 'All categories',
    /** After a subcategory's name. */
    inMain: (main) => `in ${main}`,
    /** Read out as one types; the first match is highlighted. */
    found: (descriptions, categories, first) =>
      `${count(descriptions, 'description')}, ${count(categories, 'category', 'categories')}. Enter chooses ${first}.`,
    nothingFound: (query) => `Nothing found for “${query}”.`,
    backToEntry: 'Back to the transaction',
    closeSearch: 'Close the search',
    noCategories:
      'No categories yet. Add the first one in Settings, under Categories.',
    singleCategories: 'Without subcategories',
    account: 'Account',
    fromAccount: 'From account',
    toAccount: 'To account',
    toAmount: (currency) => `Amount received (${currency})`,
    toAmountHint:
      'The accounts have different currencies; enter the amount your bank credited.',
    sameAccount: 'Choose two different accounts.',
    date: 'Date',
    today: 'Today',
    yesterday: 'Yesterday',
    pickDate: 'Pick a date',
    what: 'Description (optional)',
    whatPlaceholder: 'e.g. Coffee with Jana',
    note: 'Note (optional)',
    notePlaceholder: 'Anything you want to remember',
    saveExpense: 'Save expense',
    saveIncome: 'Save income',
    saveTransfer: 'Save transfer',
    saveChanges: 'Save changes',
    delete: 'Delete transaction',
    lockedTransfer:
      'The other account was deleted, so this transfer can’t be changed. Deleting it changes the balance of the account you kept and can’t be undone.',
    noAccounts: 'First add an account in Accounts.',
    goToAccounts: 'Go to Accounts',
    saved: (amount, label) =>
      label ? `Saved ${amount} · ${label}` : `Saved ${amount}`,
    changesSaved: 'Changes saved',
    deleted: (amount) => `Deleted ${amount}`,
    undo: 'Undo',
    undone: 'Undone',
  },
  outbox: {
    title: 'Waiting to be sent',
    offline:
      'You’re offline. New entries are saved on this phone and sent when you’re back online.',
    offlineWaiting: (n) => `You’re offline. Waiting to be sent: ${entries(n)}.`,
    serverWaiting: (n) =>
      `The server isn’t responding, we’ll try again. Waiting to be sent: ${entries(n)}.`,
    signedOut: (n) => `Sign in to send your entries. Waiting: ${entries(n)}.`,
    signIn: 'Sign in',
    refusedCount: (n) =>
      `The server didn’t accept ${entries(n)}. Edit or delete ${n === 1 ? 'it' : 'them'}.`,
    show: 'Show',
    hint: 'So far they are only on this phone and don’t count towards balances or budgets.',
    stored: (amount, label) =>
      label
        ? `Saved on this phone: ${amount} · ${label}`
        : `Saved on this phone: ${amount}`,
    refused:
      'The server didn’t accept this entry. Check the account, category, date and amount.',
    needsConnection: 'That didn’t work. Check your connection.',
    pageTitle: 'No connection',
    pageLead:
      'You can still add a transaction. It’s saved on this phone and sent when you’re online.',
    pageEmpty:
      'Connect to the internet and open moneyverse. After that you can add entries without a connection too.',
    retry: 'Try again',
    signOutTitle: 'Delete unsent entries?',
    signOutWarning: (n) =>
      `Waiting on this phone: ${entries(n)}. Signing out deletes ${n === 1 ? 'it' : 'them'}.`,
    signOutUnknown:
      'We can’t check whether entries are still waiting on this phone. If there are any, signing out deletes them.',
    signOutConfirm: 'Delete and sign out',
    signOutFailed: 'Signing out failed. Check your connection.',
  },
  transactions: {
    title: 'Transactions',
    count: entries,
    empty: 'No transactions yet. Tap + to add your first one.',
    today: 'Today',
    yesterday: 'Yesterday',
    transfer: 'Transfer',
    filter: 'Account',
    allAccounts: 'All accounts',
    search: 'Search transactions',
    searchIn: 'Name, category or note',
    nothingFound: 'Nothing found.',
    tryAnotherWord: 'Try another word.',
    tryAllAccounts: 'Try another word, or choose all accounts.',
    showOlder: 'Show older',
    loadingOlder: 'Loading…',
    onlyNewest:
      'The server isn’t responding, so older transactions may be missing here.',
    columns: {
      date: 'Date',
      name: 'Name',
      category: 'Category',
      account: 'Account',
      amount: 'Amount',
    },
    note: 'Note',
    noRate: 'no rate',
    transfersNote:
      'Transfers between your own accounts don’t count as spending.',
    monthTitle: (month) => `${month} in numbers`,
    income: 'Income',
    spent: 'Spent',
    saved: 'Saved',
    entries: 'Entries',
    inMonth: (what, month) => `${what} in ${month}`,
  },
  month: {
    day: (day) => String(day),
    title: 'Your month',
    intro:
      'Pick the day it starts, for example payday. Transactions stay as they are.',
    calendar: 'Calendar month',
    calendarHint: '1st to the last day',
    orStartsOn: 'Or starts on',
    lastDay: 'Last day',
    weekend: 'When the day falls on a weekend, it stays on that date.',
    from: (day) => `From the ${ordinal(day)}`,
    fromLast: 'From the last day',
    today: 'Today',
    band: (period, today) => `${period}, today is ${today}`,
    valuesFrom: (day) => `Next investment values are due from ${day}.`,
    saved: (name) => `Saved: ${name}`,
  },
  values: {
    title: 'Investment values',
    enter: 'Enter values',
    enterShort: 'Enter',
    enterNow: 'Enter now',
    enterNowFor: (name) => `Enter now: ${name}`,
    notDue: 'Not due now',
    intro:
      'Enter each account’s value in its own currency, as your broker, wallet or pension company shows it. Leave a field empty to keep the last value.',
    month: 'Month',
    due: (month, n) =>
      n === 1
        ? `1 investment needs its ${month} value.`
        : `${n} investments need their ${month} value.`,
    stored: (value) => `Saved: ${value}`,
    last: (month, value) => `${month}: ${value}`,
    openingValue: (value) => `Opening value: ${value}`,
    endOf: (day) => `Values as of ${day}`,
    dueFrom: (day) => `Due from ${day}.`,
    running: (month) => `${month} isn’t over yet`,
    runningHint: 'Enter today’s value; you can change it until the month ends.',
    progress: (done, all) => `${done} of ${all} entered`,
    save: (month) => `Save ${month} values`,
    saved: (n, month) =>
      n === 0 ? 'No changes' : `Saved ${count(n, 'value')} for ${month}`,
    none: 'No investment accounts yet. Add a brokerage, crypto, mutual fund, private debt or pension account in Accounts.',
    cardTitle: 'Monthly investment values',
    cardBody:
      'You enter the values of your portfolio, funds, crypto and pension by hand, each in its own currency.',
    reminder: {
      title: 'Value reminder',
      names: {
        monthly: 'Monthly',
        quarterly: 'Every 3 months',
        half_yearly: 'Twice a year',
        yearly: 'Yearly',
        never: 'Never',
      },
      saved: (name) => `Value reminder: ${name}`,
      next: (month) => `next for ${month}`,
      nextValue: (month) => `The next value is due for ${month}.`,
      none: 'No reminder',
      monthlyHint: 'A value is due for every month, once it ends.',
      countedHint: 'Counted from the last value you entered.',
      neverHint:
        'This account never asks for a value. You can enter one at any time.',
    },
    history: 'Monthly values',
    carriedMark: 'carried over',
    notYet: 'Not entered yet',
    missing: (month) => `${month} value is missing.`,
    close: 'Close reminder',
    closed: (month) => `Closed until ${month} ends`,
    opening: 'opening value',
  },
  data: {
    title: 'Data',
    subtitle:
      'Accounts, categories, transactions, monthly values and budgets in one file.',
    exportTitle: 'Download all data',
    exportBody:
      'One JSON file with all your accounts, categories, transactions, monthly values and budgets. Keep it wherever you like; you can upload it again.',
    exportButton: 'Download file',
    importTitle: 'Upload data from a file',
    importBody:
      'Uploads a file downloaded from moneyverse. This only works in an empty app (no accounts, categories or transactions), so nothing is duplicated. If the file has an error, nothing is saved.',
    fileLabel: 'JSON file',
    importButton: 'Upload data',
    noFile: 'Choose a file.',
    tooLarge: 'The file is larger than 4.4 MB.',
    invalidFile:
      'This isn’t a valid moneyverse file, or it is damaged. Nothing was saved.',
    notEmpty:
      'The app already has data. You can only upload a file into an empty app, so nothing is duplicated.',
    imported: (s) =>
      `Uploaded: ${count(s.accounts, 'account')}, ${count(s.categories, 'category', 'categories')}, ${count(s.transactions, 'transaction')} and ${count(s.monthValues, 'monthly value')}.`,
  },
  error: {
    title: 'Something went wrong',
    failed: 'The page couldn’t be loaded',
    body: 'Try again. If it keeps happening, tell the administrator.',
    retry: 'Try again',
    home: 'Back to Overview',
    code: (digest) => `Error code: ${digest}`,
  },
  notFound: {
    title: 'Page not found',
    empty: 'There’s nothing here',
    body: 'The link is wrong, or the entry has been removed.',
    home: 'Back to Overview',
  },
  overview: {
    title: 'Overview',
    emptyTitle: 'Nothing here yet',
    emptyBody:
      'Once you add accounts and your first transactions, you’ll see your net worth, accounts and monthly spending here.',
    everyday: 'Everyday balance',
    // Under the balance's line: "Today −640 Kč"; pointing at a day, "Balance 86 730 Kč".
    today: 'Today',
    noChange: 'no change',
    balance: 'Balance',
    started: (day) => `Started ${day}`,
    byDay: (start, day, now) => `From ${start} on ${day} to ${now} today.`,
    byMonth: (start, month, now) =>
      `From ${start} in ${month} to ${now} today.`,
    thisMonth: 'this month',
    missingRate:
      'Some EUR or USD accounts aren’t in these totals, because their ČNB rate is missing.',
    chartSoon: 'Your chart starts filling in next month.',
    noEntries:
      'No transactions yet. Tap + to add your first one. It takes about five seconds.',
    setup: {
      title: 'Get set up',
      lead: (done, all) =>
        `${done} of ${all} done. A few minutes now saves you typing later.`,
      done: 'Done',
      accounts: {
        title: 'Add your accounts',
        hint: 'Current, savings, cards',
      },
      investments: {
        title: 'Add investments',
        hint: 'Portfolio, funds, crypto, pension',
      },
      budgets: {
        title: 'Set budgets',
        hint: 'Monthly limits for what you spend on',
      },
      recurring: {
        title: 'Add recurring payments',
        hint: 'Rent, subscriptions, salary',
      },
    },
  },
  accounts: {
    title: 'Accounts',
    summary: (n, currencies) =>
      `${count(n, 'account')} · ${currencies.join(', ')}`,
    emptyTitle: 'No accounts yet',
    emptyBody:
      'Add a current account, card, savings or investments. Each account can be in CZK, EUR or USD.',
    add: 'Add account',
    addTitle: 'New account',
    editTitle: 'Edit account',
    detailTitle: 'Account',
    backToList: 'Back to Accounts',
    balanceTrend: 'Balance over time',
    valueTrend: 'Value over time',
    balanceName: 'Balance',
    valueName: 'Value',
    netWorth: 'Net worth',
    assets: 'Assets',
    debts: 'Debts',
    groups: {
      everyday: 'Everyday',
      savings: 'Savings',
      investments: 'Investments',
      retirement: 'Pension',
    },
    types: {
      checking: 'Current',
      credit_card: 'Credit card',
      savings: 'Savings',
      brokerage: 'Brokerage',
      crypto: 'Crypto',
      managed_fund: 'Mutual fund',
      private_debt: 'Private debt',
      retirement: 'Pension',
    },
    fields: {
      everyday: 'Count in everyday balance',
      everydayHint:
        'Overview adds up the accounts you live on. What you owe on a card is subtracted.',
      name: 'Name',
      namePlaceholder: 'e.g. Current account',
      type: 'Type',
      currency: 'Currency',
      opening: 'Opening balance',
      openingDebt: 'Opening debt',
      openingValue: 'Opening value',
      openingHint:
        'The balance on that day. Add anything later as transactions.',
      openingDebtHint:
        'What you owe on the card on that day, as a positive number.',
      openingValueHint:
        'The value on that day. You’ll enter further values once a month.',
      privateDebtHint:
        'Money you’ve lent out, directly or through a fund. Enter what it is worth now, without what has been repaid.',
      openedOn: 'As of',
      currencyFixed: (currency) =>
        `In ${currency}. The currency can’t be changed.`,
      iconFrom: 'Account icon',
      iconSet: 'Icon set',
      iconWebsite: 'Website',
      ownPicture: 'Upload',
      website: 'Website address',
      websiteNote:
        'We fetch the site’s icon once and keep a copy. Nothing about your account is sent.',
      websiteMissing: 'Enter a website address.',
      websiteFailed: 'The icon couldn’t be loaded. Upload a picture instead.',
      websiteTooMany:
        'That’s enough tries for now. Try again in an hour, or upload a picture.',
      loadIcon: 'Load icon',
      iconOf: (website) => `Icon from ${website}`,
      picture: 'A picture, such as your bank’s logo',
      choosePicture: 'Choose picture',
      pictureInvalid: 'The picture couldn’t be loaded. Try a PNG or JPEG.',
      pictureOf: (name) => `Picture of ${name}`,
      otherPictures: 'Used by your other accounts',
    },
    balance: 'Balance today',
    ofAssets: (share) => `${share} of assets`,
    lessThan: (share) => `< ${share}`,
    thisYear: (change) => `${change} this year`,
    valueOf: (month) => `Value from ${month}`,
    transactionsTitle: 'Transactions',
    noTransactions: 'No transactions yet. Tap + to add your first one.',
    changeType: {
      toValues:
        'You’ll enter this account’s value each month. Past months keep their balances, and transactions no longer change them.',
      toTransactions:
        'The balance will come from the opening balance and transactions. Values you’ve entered are kept but not used.',
      question: (before, after) =>
        `This changes the balance from ${before} to ${after}. Nothing is deleted, so you can change the type back.`,
      confirm: 'Change type',
      recurring: (names) =>
        `This account has active recurring payments: ${names.join(', ')}. End them or move them to another account first.`,
    },
    deletedAccount: 'Deleted account',
    delete: {
      title: 'Delete account?',
      button: 'Delete account',
      goes: (d) => {
        const parts = [
          d.transactions && count(d.transactions, 'transaction'),
          d.values && count(d.values, 'monthly value'),
          d.recurring && count(d.recurring, 'recurring payment'),
        ].filter(Boolean)
        const list = new Intl.ListFormat('en-GB').format(parts as string[])
        return `This deletes the account${list && ` with ${list}`}. Your past net worth, spending and income may change.`
      },
      stays: (n) =>
        `${count(n, 'transfer')} with your other accounts ${n === 1 ? 'stays' : 'stay'} there, so their balances don’t change.`,
      forGood: 'This can’t be undone.',
      typeName: (name) => `Type “${name}” to confirm`,
      wrongName: 'This isn’t the account’s name.',
    },
    archivedNote:
      'An archived account takes no new transactions. Its history stays, and it isn’t counted in your net worth.',
    archivedCounted:
      'An archived account takes no new transactions. Its history stays, and it still counts towards your net worth.',
    includeArchived: 'Include archived accounts',
    includeArchivedHint: 'In your net worth and its charts.',
    withArchived: (n) => `Including ${count(n, 'archived account')}`,
    archivingLeaves: (amount) =>
      `This account’s balance is ${amount}. Once archived, it’s no longer counted in your net worth or its charts. Its spending and income stay in your totals.`,
  },
  order: {
    change: 'Change order',
    title: 'Order of accounts',
    accountsHint:
      'Drag an account or use its arrows. Lists where you choose an account follow this order too.',
    overviewHint: (n) =>
      `Drag an account or use its arrows. Overview shows the first ${n}.`,
    notShown: 'Not shown on Overview',
    automatic: 'Automatic',
    up: (name) => `Move ${name} up`,
    down: (name) => `Move ${name} down`,
    place: (name, place, all) => `${name}: ${place} of ${all}`,
  },
  categories: {
    title: 'Categories',
    subtitle: 'Spending and income',
    expense: 'Spending',
    income: 'Income',
    add: 'Add category',
    addTitle: 'New category',
    editTitle: 'Edit category',
    kind: 'Kind',
    name: 'Name',
    namePlaceholder: 'e.g. Groceries',
    icon: 'Icon',
    duplicate: 'A category with this name already exists.',
    emptyExpense: 'No spending categories yet.',
    emptyIncome: 'No income categories yet.',
    kindFixed: 'The kind can’t be changed once the category exists.',
    parent: 'Belongs under',
    noParent: 'None, it’s a main category',
    mainColor: (main) => `Same colour as ${main}`,
    mainColorHint: 'It changes with the main category.',
    hasSubcategories: 'It has subcategories, so it stays a main category.',
    archivedWith: (main) =>
      `Archived together with its main category ${main}. Restoring brings both back.`,
    archiveAll: (n) =>
      `This also archives ${count(n, 'subcategory', 'subcategories')}. Transactions stay.`,
    archiveAllConfirm: 'Archive all',
  },
  plan: {
    title: 'Plan',
    subtitle: 'Budgets and recurring payments',
    view: 'Plan view',
    budgets: 'Budgets',
    calendar: 'Calendar',
    forecasts: 'Forecasts',
  },
  forecasts: {
    emptyTitle: 'Would another way cost less?',
    empty:
      'Pick a category, a period and a cost to beat. As you log spending, the forecast shows whether it pays off.',
    states: {
      too_early: 'Too early to tell',
      on_track: 'On track',
      too_close: 'Too close to call',
      not_working_out: 'Not working out',
      paid_off: 'It paid off',
      not_paid_off: 'It didn’t pay off',
    },
    words: {
      too_early: 'spent so far',
      on_track: 'likely saved',
      too_close: 'likely total',
      not_working_out: 'likely lost',
      paid_off: 'saved',
      not_paid_off: 'lost',
      over: 'over already',
    },
    startsOn: (day) => `It starts on ${day}.`,
    waits: (days, day) =>
      `The forecast starts after ${count(days, 'day')}, on ${day}.`,
    between: (from, to, day) =>
      from === to
        ? `About ${from} by ${day}, if you keep this pace.`
        : `Between ${from} and ${to} by ${day}, if you keep this pace.`,
    close: (saving, losing, day) =>
      `By ${day} you could end anywhere from saving ${saving} to losing ${losing}.`,
    reached: (cost, name, days) =>
      `Spending reached ${cost} (${name}) ${
        days === 0
          ? 'on the last day.'
          : `with ${count(days, 'day')} still to go.`
      }`,
    final: (spent, cost, name) =>
      `You spent ${spent} instead of ${cost} (${name}).`,
    chart: (name) => `${name}: spending day by day`,
    day: 'Day',
    spent: 'Spent',
    forecast: 'Forecast',
    range: 'Likely range',
    likely: (from, to) =>
      from === to ? `about ${from}` : `about ${from} to ${to}`,
    about: (amount) => `about ${amount}`,
    pace: 'Your pace',
    youSpend: 'You spend',
    youSpent: 'You spent',
    breakEven: 'Break-even',
    aMonth: (amount) => `${amount} a month`,
    unknown: 'Not known yet',
    room: (left, more) =>
      `You can spend ${left} more${
        more ? `, about ${count(more, 'purchase')} like yours,` : ''
      } and still come out ahead.`,
    cheaper: (name) => `Cheaper this time: ${name}.`,
    next: (day) => `The next round starts on ${day}.`,
    once: 'This forecast doesn’t repeat.',
    purchases: 'Purchases',
    bought: (n) => count(n, 'purchase'),
    noPurchases: 'Nothing bought yet.',
    others: 'Other forecasts',
    missingRate:
      'Some EUR or USD purchases can’t be converted, because their ČNB rate is missing. The forecast leaves them out for now.',
  },
  recurring: {
    previous: 'Previous month',
    next: 'Next month',
    weekdays: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    dayPayments: (n) => count(n, 'payment'),
    legend: 'Payment',
    unconfirmed: 'Not confirmed',
    confirmed: 'Confirmed',
    skipped: 'Skipped',
    waiting: 'Waiting to be confirmed',
    nothingOn: 'Nothing is due on this day.',
    out: 'Payments and transfers',
    income: 'Income',
    missingRate:
      'An amount in EUR or USD can’t be converted, because its ČNB rate is missing. The total leaves it out.',
    all: 'Recurring payments',
    add: 'Add payment',
    emptyTitle: 'No recurring payments yet',
    emptyBody:
      'Add your rent, subscriptions, salary or a transfer to savings. When one is due, you confirm it with one tap.',
    noAccounts: 'First add an account in Accounts.',
    every: (months) =>
      months === 1
        ? 'Monthly'
        : months === 12
          ? 'Yearly'
          : months % 12 === 0
            ? `Every ${months / 12} years`
            : `Every ${months} months`,
    custom: 'Custom…',
    customCount: 'Repeat every',
    customUnit: 'Unit',
    units: {
      months: (n) => (n === 1 ? 'month' : 'months'),
      years: (n) => (n === 1 ? 'year' : 'years'),
    },
    everyInvalid: 'Enter 1 to 120 months, or 1 to 10 years.',
    dueOn: (day) => `Due since ${day}`,
    nextOn: (day) => `Next on ${day}`,
    confirm: 'Confirm',
    other: 'Different amount',
    skip: 'Skip this month',
    unskip: 'Undo skip',
    about: (name, day) => ` ${name}, ${day}`,
    archived:
      'The account or category is archived. Choose another one for this payment in Plan, or end it.',
    skippedToast: (name) => `Skipped: ${name}`,
    confirmTitle: 'Confirm payment',
    amount: (currency) => `Amount (${currency})`,
    paidOn: 'Date',
    onlyThisTime: 'The change applies to this month only.',
    newTitle: 'New recurring payment',
    editTitle: 'Edit recurring payment',
    name: 'Name',
    namePlaceholder: 'e.g. Rent',
    choose: 'Choose',
    noCategories:
      'You have no category for this type yet. Add one in Categories.',
    repeat: 'Repeats',
    firstOn: 'First on',
    nextDue: 'Next due',
    dayHint: 'In a shorter month it falls on the last day.',
    dateTooEarly: (day) => `Enter ${day} or a later day.`,
    save: 'Save payment',
    saved: 'Payment saved',
    end: 'End payment',
    endHint: 'Confirmed transactions stay.',
    ended: (name) => `Ended: ${name}`,
    upcoming: 'Coming up',
    everyMonth: (amount) => `${amount} every month`,
  },
  budgets: {
    summary: (month) => `${month} budget`,
    of: (budget) => `of ${budget}`,
    spentOf: (budget) => `spent of ${budget}.`,
    // "You have 11 530 Kč left for 4 more days."
    left: 'You have',
    leftFor: (days) =>
      days === 0
        ? 'left for today.'
        : days === 1
          ? 'left until tomorrow.'
          : `left for ${days}\u00a0more\u00a0days.`,
    overBy: 'That’s over budget by',
    // After the chart's large figure: "11 530 Kč left".
    leftWord: 'left',
    overWord: 'over',
    today: 'Today',
    daysToGo: (days) =>
      days === 0 ? 'last day of the month' : `${count(days, 'day')} to go`,
    over: (amount) => `${amount} over`,
    fast: 'Faster pace',
    without: 'Without a budget',
    withoutSpent: (amount) =>
      `Spent ${amount}. It doesn’t count towards the budget.`,
    // Spending in the smaller budgets, together.
    others: 'Other',
    // For screen readers: "Food: 5 153 Kč, 150 Kč over", and what is in "Other".
    block: (name, amount, over) =>
      over === null ? `${name}: ${amount}` : `${name}: ${amount}, ${over} over`,
    blockOf: (block, parts) => `${block} (${parts.join('; ')})`,
    nothingSpent: 'Nothing spent yet',
    emptyTitle: 'No budgets yet',
    toCategories: 'Add category',
    missingRate:
      'Some EUR or USD spending can’t be converted, because its ČNB rate is missing. Budgets leave it out for now.',
    open: 'Budgets',
    hint: 'Tap a budget to change it. EUR and USD spending counts at ČNB daily rates.',
    partly: 'Without subcategories in a budget',
    addTo: 'Add to a budget',
    coversWithout: (name, without) =>
      `${name} without ${new Intl.ListFormat('en').format(without)}`,
    noCovers: 'No categories. Its amount still counts.',
    empty: 'No budget yet. Set how much you want to spend each month.',
    noCategories: 'A budget covers spending categories. Add one first.',
    add: 'New budget',
    addTitle: 'New budget',
    editTitle: 'Edit budget',
    name: 'Name',
    namePlaceholder: 'e.g. Going out',
    amount: 'Amount a month (CZK)',
    amountHint: (month) =>
      `Applies from ${month} on. Earlier months keep theirs.`,
    categories: 'Categories',
    searchCategories: 'Search categories',
    noMatch: 'No category matches.',
    withSubs: 'With all its subcategories',
    withMain: (main) => `Included with ${main}`,
    inOther: (budget) => `In ${budget}`,
    inOtherWith: (budget, main) => `In ${budget}, with ${main}`,
    movesFrom: (budget) => `Moves here from ${budget}`,
    takenFrom: (budget) => `Taken out of ${budget}`,
    nameMissing: 'Enter a name.',
    amountMissing: 'Enter an amount above zero.',
    categoryMissing: 'Choose at least one category.',
    save: 'Save budget',
    saved: 'Budget saved',
    same: 'No changes',
    delete: 'Delete budget',
    deleted: 'Budget deleted',
  },
  charts: {
    monthColumn: 'Month',
    title: 'Charts',
    subtitle: 'Trends and comparisons',
    emptyTitle: 'Nothing to draw yet',
    emptyBody:
      'Charts of your net worth, balances and categories appear once you add your first account in Accounts.',
    range: 'Period',
    all: 'All',
    months: (n) => count(n, 'month'),
    covers: (n) => `Charts cover ${count(n, 'month')} so far.`,
    netWorth: 'Net worth',
    worth: {
      show: 'What to show',
      accounts: 'Accounts',
      byAccount: 'Net worth by account',
      period: 'Net worth period',
      periods: {
        1: { short: '1M', long: '1 month' },
        3: { short: '3M', long: '3 months' },
        6: { short: '6M', long: '6 months' },
        12: { short: '1Y', long: '1 year' },
        all: { short: 'All', long: 'All time' },
        custom: { short: 'Dates', long: 'Custom' },
      },
      from: 'From',
      to: 'To',
      in: (period) => `in ${period}`,
      since: (day) => `since ${day}`,
      added: (amount) => `, of which ${amount} from accounts you added`,
      on: (day) => `${day}: `,
      dayColumn: 'Day',
      list: 'Accounts in the graph',
      notYet: 'not added yet',
      tooShort: 'The graph appears once it has at least two days.',
      failed: 'The period couldn’t be loaded. Try again.',
      note: (currency) =>
        `Investments and pensions move evenly between the values you enter. ${
          currency === 'CZK'
            ? 'EUR and USD accounts are converted at each day’s ČNB rate.'
            : `Amounts in ${currency} are converted at each day’s ČNB rate, so they also move with the rate.`
        }`,
    },
    estimatedNote: 'Some amounts are converted at the last known rate.',
    missingNote:
      'Some EUR or USD amounts can’t be converted, because their ČNB rate is missing. Totals and charts leave them out for now.',
    spendingByMonth: 'Spending per month',
    spendingOf: (category) => `Spending per month: ${category}`,
    category: 'Spending category',
    direct: 'No subcategory',
    parts: (category) => `Subcategories: ${category}`,
    wholeCategory: 'All',
    allSpending: 'All spending',
    spending: 'Spending',
    average: (n) => (n === 1 ? '1-month average' : `${n}-month average`),
    averageIs: (average, value) => `${average}: ${value}`,
    currentMonthNote: 'The last month isn’t complete yet.',
    vsAverage: (month) => `${month} vs your average`,
    averageShort: (value) => `average ${value}`,
    newSpending: 'new',
    noSpending: 'No spending this month yet.',
    noSpendingYet: 'No spending yet.',
    noHistory: 'The average appears after your first full month.',
    incomeVsSpending: 'Income and spending',
    income: 'Income',
    totalFor: (months) => `Total for ${months}`,
    saved: 'You saved',
    savedShare: (percent) => `, which is ${percent} of income.`,
    overspent: 'You spent',
    overspentRest: 'more than came in.',
    spentIn: (month) => `${month} spending`,
    seeCharts: 'Charts',
  },
  color: 'Colour',
  colors: {
    terra: 'Terracotta',
    sage: 'Sage',
    ochre: 'Ochre',
    plum: 'Plum',
    slate: 'Slate',
    clay: 'Brown',
    stone: 'Grey',
    teal: 'Teal',
    olive: 'Olive',
    rose: 'Pink',
    sky: 'Sky blue',
    indigo: 'Indigo',
  },
  iconPicker: {
    search: 'Search icons',
    searchIn: 'Such as rent or coffee',
    none: 'No icon matches. Try another word.',
  },
  // What else the search for an icon finds it by.
  iconWords: {
    wallet: 'money purse cash account everyday',
    card: 'credit debit bank payment',
    cash: 'money note bill salary income',
    coin: 'bitcoin crypto cryptocurrency currency',
    euro: 'currency money foreign',
    piggy: 'savings reserve save',
    trend: 'investment stocks shares chart profit',
    pie: 'fund portfolio investment share',
    bank: 'institution state government office court tax',
    safe: 'deposit vault reserve security savings',
    gold: 'metal silver investment treasure',
    percent: 'interest discount cashback sale rate',
    receipt: 'bill invoice tax fee expense',
    contract: 'agreement document loan mortgage paper',
    lend: 'loan debt give donation charity help',
    repeat: 'subscription recurring transfer exchange regular',
    cart: 'groceries food supermarket shop',
    cutlery: 'restaurant eating out lunch dinner food meal',
    cup: 'coffee tea cafe drink breakfast',
    glass: 'wine alcohol bar pub drink beer party',
    bag: 'shopping clothes shop purchase',
    shirt: 'clothes clothing fashion',
    box: 'parcel delivery package stuff things storage',
    gift: 'present birthday christmas celebration',
    home: 'housing rent mortgage living household',
    key: 'rent housing flat lease',
    building: 'office company property flat rent hotel',
    sofa: 'furniture living room furnishing',
    wrench: 'repair tool service maintenance workshop',
    bolt: 'electricity energy power',
    drop: 'utilities heating bathroom',
    flame: 'gas heating energy fire',
    plant: 'garden flower nature',
    paw: 'pet dog cat animal vet',
    car: 'vehicle transport auto driving taxi',
    fuel: 'petrol gas diesel transport',
    train: 'public transport tram metro railway travel',
    bus: 'public transport coach trolleybus intercity travel',
    bike: 'cycling sport transport',
    plane: 'flight holiday vacation travel airport',
    suitcase: 'holiday vacation travel trip hotel luggage',
    globe: 'world travel internet services abroad',
    heart: 'health love care charity relationship',
    medical: 'health doctor hospital healthcare dentist',
    pill: 'medicine pharmacy drugs health vitamins',
    scissors: 'hairdresser haircut barber beauty care',
    dumbbell: 'gym sport fitness exercise',
    people: 'family friends relationship group',
    pram: 'baby child kids children',
    umbrella: 'insurance pension retirement rain',
    shield: 'insurance protection security safety',
    briefcase: 'work job salary business freelance',
    school: 'education study university course',
    book: 'reading education library magazine',
    laptop: 'computer electronics software work',
    phone: 'mobile tariff electronics call',
    cloud: 'software internet hosting subscription services',
    gamepad: 'games gaming fun console play',
    ticket: 'cinema theatre concert culture entertainment fun',
    music: 'concert streaming instrument entertainment',
    camera: 'photo hobby electronics film',
    tag: 'label price other sale',
    star: 'favourite special wish',
    flag: 'goal country target',
    dots: 'other more miscellaneous rest',
  },
  iconGroups: {
    money: 'Money',
    food: 'Food and shopping',
    home: 'Home',
    travel: 'Travel',
    health: 'Health and family',
    work: 'Work and free time',
    other: 'Other',
  },
  icons: {
    wallet: 'Wallet',
    card: 'Payment card',
    cash: 'Banknote',
    coin: 'Coin',
    euro: 'Euro',
    piggy: 'Piggy bank',
    trend: 'Growth',
    pie: 'Pie chart',
    bank: 'Bank',
    safe: 'Safe',
    gold: 'Gold bars',
    percent: 'Percent',
    receipt: 'Receipt',
    contract: 'Contract',
    lend: 'Hand with a coin',
    repeat: 'Repeat',
    cart: 'Shopping cart',
    cutlery: 'Cutlery',
    cup: 'Cup',
    glass: 'Glass',
    bag: 'Bag',
    shirt: 'T-shirt',
    box: 'Box',
    gift: 'Gift',
    home: 'House',
    key: 'Key',
    building: 'Building',
    sofa: 'Sofa',
    wrench: 'Wrench',
    bolt: 'Lightning bolt',
    drop: 'Water drop',
    flame: 'Flame',
    plant: 'Plant',
    paw: 'Paw',
    car: 'Car',
    fuel: 'Fuel pump',
    train: 'Train',
    bus: 'Bus',
    bike: 'Bicycle',
    plane: 'Plane',
    suitcase: 'Suitcase',
    globe: 'Globe',
    heart: 'Heart',
    medical: 'Medical cross',
    pill: 'Pill',
    scissors: 'Scissors',
    dumbbell: 'Dumbbell',
    people: 'People',
    pram: 'Pram',
    umbrella: 'Umbrella',
    shield: 'Shield',
    briefcase: 'Briefcase',
    school: 'Graduation cap',
    book: 'Book',
    laptop: 'Laptop',
    phone: 'Phone',
    cloud: 'Cloud',
    gamepad: 'Game controller',
    ticket: 'Ticket',
    music: 'Music note',
    camera: 'Camera',
    tag: 'Tag',
    star: 'Star',
    flag: 'Flag',
    dots: 'Three dots',
  },
  auth: {
    signInTitle: 'Sign in',
    signInLead: 'Sign in with the passkey saved on this device.',
    signInButton: 'Sign in with a passkey',
    signInFailed: 'Signing in failed. Try again.',
    inviteOnly: 'No account? Moneyverse is by invitation only.',
    signOut: 'Sign out',
    inviteTitle: 'Invitation',
    inviteHeading: 'Your invitation to moneyverse',
    inviteLead:
      'Create a passkey. It’s saved on this device (or in your password manager), and you’ll sign in with it instead of a password.',
    inviteButton: 'Create passkey',
    inviteFailed:
      'The passkey couldn’t be created. The invitation may have expired or already been used.',
    inviteIncomplete:
      'The invitation link is incomplete. Open the whole link you were sent.',
  },
})

function english(version: 'en' | 'en-comma') {
  const { formatCount, formatAmount } = formatsFor(version)
  const count: Counting['count'] = (n, one, many = `${one}s`) =>
    `${formatCount(n)} ${n === 1 ? one : many}`
  return texts({
    count,
    entries: (n) => count(n, 'entry', 'entries'),
    example: formatAmount(123_450),
  })
}

export const en = english('en')
/** The same texts with a comma between thousands (MON-112). */
export const enComma = english('en-comma')
