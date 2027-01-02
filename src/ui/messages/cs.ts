// The Czech texts (R-25, ADR 0016): a plain object rather than a translation library. Its shape is
// the type every language has to fill (./index.ts); amounts and dates go through ../format.ts.

/** Czech counting: 1 účet, 2–4 účty, 0 or 5+ účtů. */
function count(n: number, one: string, few: string, many: string) {
  return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`
}

const entries = (n: number) => count(n, 'záznam', 'záznamy', 'záznamů')

export const cs = {
  app: {
    name: 'moneyverse',
    description: 'Osobní správce financí',
  },
  shell: {
    skipToContent: 'Přeskočit na obsah',
  },
  nav: {
    label: 'Hlavní navigace',
    home: 'moneyverse, Přehled',
    overview: 'Přehled',
    transactions: 'Transakce',
    accounts: 'Účty',
    add: 'Přidat transakci',
    plan: 'Plán',
    charts: 'Grafy',
    settings: 'Nastavení',
  },
  theme: {
    label: 'Vzhled',
    system: 'Podle systému',
    light: 'Světlý',
    dark: 'Tmavý',
    intro: 'Podle systému se řídí vaším telefonem nebo počítačem.',
  },
  settings: {
    title: 'Nastavení',
    backTo: 'Zpět na Nastavení',
    look: 'Zobrazení',
    language: 'Jazyk',
    hideNumbers: 'Skrýt čísla',
    languageIntro: 'Změní se s ním i data a čísla.',
    // Shown in English only (MON-112): the Czech comma starts the decimals.
    numberFormat: 'Formát čísel',
    numberFormats: {
      space: 'Mezera mezi tisíci',
      comma: 'Čárka mezi tisíci',
    },
    // Each in its own language, so people find theirs whatever is shown.
    languages: { en: 'English', cs: 'Čeština' },
    money: 'Peníze',
    currency: 'Měna součtů',
    currencies: { CZK: 'Koruny', EUR: 'Eura', USD: 'Dolary' },
    currencyIntro:
      'Platí pro součty, rozpočty a grafy. Rozpočty se dál zadávají v korunách.',
    oneTotal: 'Jeden součet',
    currencyNoRate: 'Zatím chybí kurz ČNB, proto součty zůstávají v korunách.',
    currencySaved: (name: string) => `Měna součtů: ${name}`,
    manage: 'Správa',
    account: 'Přihlášení',
    signedIn: 'Přihlášeno',
    version: (number: string) => `Verze ${number}`,
  },
  devices: {
    title: 'Zařízení a klíče',
    intro:
      'Kde jste přihlášeni a které přístupové klíče vás přihlásí. Když zařízení ztratíte, odhlaste ho a odeberte jeho klíč.',
    signedIn: 'Přihlášená zařízení',
    thisDevice: 'Toto zařízení',
    unknown: 'Neznámé zařízení',
    lastUsed: (day: string) => `Naposledy použito ${day}`,
    signOut: 'Odhlásit',
    signOutOne: (name: string) => `Odhlásit: ${name}`,
    signOutOthers: 'Odhlásit všechna ostatní',
    signedOut: (name: string) => `Zařízení je odhlášené: ${name}`,
    othersSignedOut: 'Všechna ostatní zařízení jsou odhlášená.',
    keptNames:
      'V odhlášeném zařízení můžou zůstat názvy účtů a kategorií, dřívější popisy a neodeslané záznamy uložené pro použití bez připojení.',
    passkeys: 'Přístupové klíče',
    passkey: 'Přístupový klíč',
    added: (day: string) => `Přidáno ${day}`,
    remove: 'Odebrat',
    removeOne: (name: string, detail: string) =>
      `Odebrat: ${name}${detail && `, ${detail}`}`,
    passkeysHint:
      'Klíč může být ve více zařízeních, když ho sdílí správce hesel.',
    onlyPasskeyHint:
      'Jediný klíč odebrat nejde, už byste se nepřihlásili. Další přidáte pozvánkou pro nové zařízení.',
    removeTitle: 'Odebrat přístupový klíč?',
    removeBody:
      'Tímto klíčem se už nikdo nepřihlásí. Nejde to vrátit. Zařízení, která jsou přihlášená, odhlaste zvlášť.',
    removeConfirm: 'Odebrat klíč',
    removed: 'Přístupový klíč je odebraný.',
    lastPasskey: 'Klíč se neodebral: je jediný, nebo už tu není.',
    failed: 'Nepovedlo se to. Zkontrolujte připojení a zkuste to znovu.',
  },
  // Subfloor's DateField (its own words, in Czech).
  dateField: {
    open: 'Vybrat datum',
    close: 'Zavřít',
    previous: 'Předchozí měsíc',
    next: 'Další měsíc',
    today: 'Dnes',
    clear: 'Vymazat',
    invalid: 'Zadejte datum, například {example}.',
  },
  timeField: {
    open: 'Vybrat čas',
    close: 'Zavřít',
    hour: 'Hodina',
    minute: 'Minuta',
    clear: 'Vymazat',
    invalid: 'Zadejte čas, například {example}.',
  },
  common: {
    loading: 'Načítání…',
    clearSearch: 'Vymazat hledání',
    chooseFile: 'Vybrat soubor',
    noFileChosen: 'Žádný soubor nevybrán',
    close: 'Zavřít',
    save: 'Uložit',
    cancel: 'Zrušit',
    archive: 'Archivovat',
    unarchive: 'Obnovit',
    archived: 'Archivované',
  },
  money: {
    estimated:
      'Přepočteno posledním známým kurzem ČNB; kurz pro tento den zatím není.',
    missingRate:
      'Některý účet v cizí měně nejde přepočítat, protože zatím chybí kurz ČNB. Součet ho nezahrnuje.',
  },
  forms: {
    invalid: 'Zkontrolujte zadané údaje.',
    notFound: 'Záznam už neexistuje. Obnovte stránku.',
    failed: 'Uložení se nepovedlo. Zkuste to znovu.',
    nameRequired: 'Vyplňte název (nejvýš 80 znaků).',
    amountInvalid: 'Zadejte částku jako 1\u00a0234,50.',
    amountRange: 'Zadejte částku od {min} do {max}.',
    countRange: (min: number, max: number) =>
      `Zadejte celé číslo od ${min} do ${max}.`,
    dateInvalid: 'Zadejte platné datum v letech 1970 až 2099.',
    debtPositive: 'Dluh zadejte jako kladné číslo.',
  },
  quickAdd: {
    newTitle: 'Nová transakce',
    editTitle: 'Upravit transakci',
    kind: 'Typ',
    expense: 'Výdaj',
    income: 'Příjem',
    transfer: 'Převod',
    amount: 'Částka',
    backspace: 'Smazat číslici',
    decimal: 'Desetinná čárka',
    calculator: 'Kalkulačka',
    signs: { '-': 'Minus', '+': 'Plus', '*': 'Krát', '/': 'Děleno' },
    divideByZero: 'Nulou nelze dělit',
    notPositive: 'Výsledek musí být větší než nula',
    tooLarge: 'Výsledek je příliš velký',
    category: 'Kategorie',
    whatOrCategory: 'Co',
    search: 'Hledat popis nebo kategorii',
    searchHint: {
      expense: 'Hledat, např. Albert',
      income: 'Hledat, např. Výplata',
    },
    change: 'Změnit',
    lastUsedWith: (what: string) => `Naposledy u: ${what}`,
    descriptions: 'Popisy',
    categories: 'Kategorie',
    recentDescriptions: 'Nedávné popisy',
    recentCategories: 'Nedávné kategorie',
    allCategories: 'Všechny kategorie',
    inMain: (main: string) => `· ${main}`,
    found: (descriptions: number, categories: number, first: string) =>
      `${count(descriptions, 'popis', 'popisy', 'popisů')}, ${count(categories, 'kategorie', 'kategorie', 'kategorií')}. Enter vybere ${first}.`,
    nothingFound: (query: string) => `Pro „${query}“ jsme nic nenašli.`,
    backToEntry: 'Zpět na transakci',
    closeSearch: 'Zavřít hledání',
    noCategories:
      'Zatím žádné kategorie. První přidáte v Nastavení, v části Kategorie.',
    singleCategories: 'Bez podkategorií',
    account: 'Účet',
    fromAccount: 'Z účtu',
    toAccount: 'Na účet',
    toAmount: (currency: string) => `Na cílový účet dorazilo (${currency})`,
    toAmountHint:
      'Účty mají různou měnu; zapište částku, kterou banka připsala.',
    sameAccount: 'Vyberte dva různé účty.',
    date: 'Datum',
    today: 'Dnes',
    yesterday: 'Včera',
    pickDate: 'Jiný den',
    what: 'Popis (nepovinné)',
    whatPlaceholder: 'např. Káva s Janou',
    note: 'Poznámka (nepovinné)',
    notePlaceholder: 'Cokoli, co si chcete zapamatovat',
    saveExpense: 'Uložit výdaj',
    saveIncome: 'Uložit příjem',
    saveTransfer: 'Uložit převod',
    saveChanges: 'Uložit změny',
    delete: 'Smazat transakci',
    lockedTransfer:
      'Druhý účet je smazaný, proto převod nejde upravit. Jeho smazání změní zůstatek účtu, který vám zůstal, a nejde vrátit.',
    noAccounts: 'Nejdřív si v Účtech založte účet.',
    goToAccounts: 'Přejít na Účty',
    saved: (amount: string, label: string) =>
      label ? `Uloženo ${amount} · ${label}` : `Uloženo ${amount}`,
    changesSaved: 'Změny uloženy',
    deleted: (amount: string) => `Smazáno ${amount}`,
    undo: 'Zpět',
    undone: 'Vráceno zpět',
  },
  // Entries waiting on the device (R-5).
  outbox: {
    title: 'Čeká na odeslání',
    offline:
      'Jste offline. Nové záznamy se uloží v telefonu a odešlou se, až budete zase online.',
    offlineWaiting: (n: number) =>
      `Jste offline. Čeká na odeslání: ${entries(n)}.`,
    serverWaiting: (n: number) =>
      `Server teď neodpovídá, zkusíme to znovu. Čeká na odeslání: ${entries(n)}.`,
    signedOut: (n: number) =>
      `Přihlaste se, aby se záznamy odeslaly. Čeká: ${entries(n)}.`,
    signIn: 'Přihlásit se',
    refusedCount: (n: number) =>
      `Server nepřijal ${entries(n)}. ${n === 1 ? 'Upravte ho, nebo ho smažte.' : 'Upravte je, nebo je smažte.'}`,
    show: 'Zobrazit',
    hint: 'Zatím jsou jen v tomto telefonu a nepočítají se do zůstatků ani rozpočtů.',
    stored: (amount: string, label: string) =>
      label
        ? `Uloženo v telefonu: ${amount} · ${label}`
        : `Uloženo v telefonu: ${amount}`,
    refused:
      'Server záznam nepřijal. Zkontrolujte účet, kategorii, datum a částku.',
    needsConnection: 'Teď se to nepovedlo. Zkontrolujte připojení.',
    pageTitle: 'Bez připojení',
    pageLead:
      'Novou transakci můžete zapsat i tak. Uloží se v telefonu a odešle se, až budete online.',
    pageEmpty:
      'Připojte se k internetu a otevřete moneyverse. Potom půjde zapisovat i bez připojení.',
    retry: 'Zkusit znovu',
    signOutTitle: 'Smazat neodeslané záznamy?',
    signOutWarning: (n: number) =>
      `V telefonu čeká na odeslání: ${entries(n)}. Odhlášením se ${n === 1 ? 'smaže' : 'smažou'}.`,
    signOutUnknown:
      'Nejde zjistit, jestli v telefonu ještě čekají neodeslané záznamy. Pokud ano, odhlášením se smažou.',
    signOutConfirm: 'Smazat a odhlásit',
    signOutFailed: 'Odhlášení se nepovedlo. Zkontrolujte připojení.',
  },
  transactions: {
    title: 'Transakce',
    count: (n: number) =>
      n === 1
        ? '1 záznam'
        : `${n.toLocaleString('cs-CZ')} ${n >= 2 && n <= 4 ? 'záznamy' : 'záznamů'}`,
    empty: 'Zatím žádné transakce. Přidejte první tlačítkem +.',
    today: 'Dnes',
    yesterday: 'Včera',
    transfer: 'Převod',
    filter: 'Účet',
    allAccounts: 'Všechny účty',
    search: 'Hledat v transakcích',
    searchIn: 'Název, kategorie nebo poznámka',
    nothingFound: 'Nic jsme nenašli.',
    tryAnotherWord: 'Zkuste jiné slovo.',
    tryAllAccounts: 'Zkuste jiné slovo, nebo vyberte všechny účty.',
    showOlder: 'Zobrazit starší',
    loadingOlder: 'Načítání…',
    onlyNewest: 'Server neodpovídá, takže tu mohou starší transakce chybět.',
    columns: {
      date: 'Datum',
      name: 'Název',
      category: 'Kategorie',
      account: 'Účet',
      amount: 'Částka',
    },
    /** In place of a day's total that cannot be converted to CZK. */
    note: 'Poznámka',
    noRate: 'chybí kurz',
    transfersNote: 'Převody mezi vlastními účty se nepočítají jako výdaje.',
    monthTitle: (month: string) => `${month} v číslech`,
    income: 'Příjmy',
    spent: 'Výdaje',
    saved: 'Ušetřeno',
    entries: 'Záznamy',
    inMonth: (what: string, month: string) =>
      `${what} za ${month.toLocaleLowerCase('cs-CZ')}`,
  },
  month: {
    /** A day of the month among the choices. */
    day: (day: number) => `${day}.`,
    title: 'Váš měsíc',
    intro:
      'Vyberte den, kdy začíná, třeba podle výplaty. Transakce se nezmění.',
    calendar: 'Kalendářní měsíc',
    calendarHint: 'Od prvního do posledního dne',
    orStartsOn: 'Nebo začíná dne',
    lastDay: 'Poslední den',
    weekend: 'Když den vyjde na víkend, začátek se neposouvá.',
    from: (day: number) => `Od ${day}. dne`,
    fromLast: 'Od posledního dne',
    today: 'Dnes',
    /** Read out instead of the picture of the month. */
    band: (period: string, today: string) => `${period}, dnes je ${today}`,
    valuesFrom: (day: string) => `Další hodnoty investic zadáte od ${day}.`,
    saved: (name: string) => `Uloženo: ${name.toLocaleLowerCase('cs-CZ')}`,
  },
  values: {
    title: 'Hodnoty investic',
    enter: 'Zadat hodnoty',
    enterShort: 'Zadat',
    enterNow: 'Zadat teď',
    enterNowFor: (name: string) => `Zadat teď: ${name}`,
    notDue: 'Teď není na řadě',
    intro:
      'Zadejte hodnotu každého účtu v jeho měně, jak ji ukazuje broker, peněženka nebo penzijní společnost. Prázdné pole nechá poslední hodnotu.',
    month: 'Měsíc',
    due: (month: string, count: number) =>
      `Je čas zadat hodnoty investic za ${month.toLocaleLowerCase('cs-CZ')}. ${
        count === 1 ? 'U 1 účtu zatím chybí.' : `U ${count} účtů zatím chybí.`
      }`,
    stored: (value: string) => `Uloženo: ${value}`,
    /** The value a month without its own keeps, with the month it was entered for. */
    last: (month: string, value: string) => `${month}: ${value}`,
    openingValue: (value: string) => `Počáteční hodnota: ${value}`,
    endOf: (day: string) => `Hodnoty k ${day}`,
    dueFrom: (day: string) => `Zadávají se od ${day}.`,
    running: (month: string) => `${month} ještě běží`,
    runningHint: 'Zadejte dnešní hodnotu, do konce měsíce ji můžete upravit.',
    progress: (done: number, all: number) =>
      `Zadáno ${done} ${/^([23467]|1[23467]|[23467]\d)$/.test(String(all)) ? 'ze' : 'z'} ${all}`,
    save: (month: string) =>
      `Uložit hodnoty za ${month.toLocaleLowerCase('cs-CZ')}`,
    saved: (count: number, month: string) =>
      count === 0
        ? 'Beze změny'
        : `Uloženo ${count === 1 ? '1 hodnota' : count <= 4 ? `${count} hodnoty` : `${count} hodnot`} za ${month.toLocaleLowerCase('cs-CZ')}`,
    none: 'Zatím žádné investiční účty. Brokerský účet, kryptoměnu, podílový fond nebo penzijní spoření přidáte v Účtech.',
    cardTitle: 'Měsíční hodnoty investic',
    cardBody:
      'Portfolio, fondy, kryptoměny a penzijní spoření zadáváte ručně, každé ve své měně.',
    reminder: {
      title: 'Připomínka hodnoty',
      names: {
        monthly: 'Měsíčně',
        quarterly: 'Čtvrtletně',
        half_yearly: 'Pololetně',
        yearly: 'Ročně',
        never: 'Nikdy',
      },
      saved: (name: string) =>
        `Připomínka hodnoty: ${name.toLocaleLowerCase('cs-CZ')}`,
      next: (month: string) => `další za ${month.toLocaleLowerCase('cs-CZ')}`,
      nextValue: (month: string) =>
        `Další hodnota je na řadě za ${month.toLocaleLowerCase('cs-CZ')}.`,
      none: 'Bez připomínky',
      monthlyHint: 'Hodnota je na řadě za každý měsíc, jakmile skončí.',
      countedHint: 'Počítá se od poslední zadané hodnoty.',
      neverHint: 'Účet si o hodnotu neřekne. Zadat ji můžete kdykoli.',
    },
    history: 'Měsíční hodnoty',
    carriedMark: 'převzato',
    notYet: 'Zatím nezadáno',
    missing: (month: string) =>
      `Chybí hodnota za ${month.toLocaleLowerCase('cs-CZ')}.`,
    close: 'Zavřít připomínku',
    closed: (month: string) =>
      `Zavřeno, než skončí ${month.toLocaleLowerCase('cs-CZ')}`,
    opening: 'počáteční hodnota',
  },
  data: {
    title: 'Data',
    subtitle:
      'Účty, kategorie, transakce, měsíční hodnoty a rozpočty v jednom souboru.',
    exportTitle: 'Stáhnout všechna data',
    exportBody:
      'Jeden soubor JSON se všemi účty, kategoriemi, transakcemi, měsíčními hodnotami a rozpočty. Uložte si ho, kam chcete; dá se znovu nahrát.',
    exportButton: 'Stáhnout soubor',
    importTitle: 'Nahrát data ze souboru',
    importBody:
      'Nahraje soubor stažený z moneyverse. Jde to jen do prázdné aplikace (bez účtů, kategorií a transakcí), aby se data nezdvojila. Když je v souboru chyba, neuloží se nic.',
    fileLabel: 'Soubor JSON',
    importButton: 'Nahrát data',
    noFile: 'Vyberte soubor.',
    tooLarge: 'Soubor je větší než 4,4\u00a0MB.',
    invalidFile:
      'Tohle není platný soubor z moneyverse, nebo je poškozený. Nic se neuložilo.',
    notEmpty:
      'V aplikaci už jsou data. Nahrát soubor jde jen do prázdné aplikace, aby se nic nezdvojilo.',
    imported: (s: {
      accounts: number
      categories: number
      transactions: number
      monthValues: number
    }) =>
      `Nahráno: ${count(s.accounts, 'účet', 'účty', 'účtů')}, ${count(s.categories, 'kategorie', 'kategorie', 'kategorií')}, ${count(s.transactions, 'transakce', 'transakce', 'transakcí')} a ${count(s.monthValues, 'měsíční hodnota', 'měsíční hodnoty', 'měsíčních hodnot')}.`,
  },
  error: {
    title: 'Něco se pokazilo',
    failed: 'Stránku se nepodařilo načíst',
    body: 'Zkuste to znovu. Pokud chyba trvá, dejte vědět správci.',
    retry: 'Zkusit znovu',
    home: 'Zpět na přehled',
    code: (digest: string) => `Kód chyby: ${digest}`,
  },
  notFound: {
    title: 'Stránka neexistuje',
    empty: 'Tady nic není',
    body: 'Odkaz je neplatný, nebo záznam už byl odstraněn.',
    home: 'Zpět na přehled',
  },
  overview: {
    title: 'Přehled',
    emptyTitle: 'Zatím tu nic není',
    emptyBody:
      'Až přidáte účty a první transakce, uvidíte tu čisté jmění, účty a výdaje za měsíc.',
    everyday: 'Peníze na každý den',
    today: 'Dnes',
    noChange: 'beze změny',
    balance: 'Zůstatek',
    started: (day: string) => `Začátek ${day}`,
    byDay: (start: string, day: string, now: string) =>
      `${day} to bylo ${start}, dnes ${now}.`,
    byMonth: (start: string, month: string, now: string) =>
      `${month}: ${start}, dnes ${now}.`,
    thisMonth: 'tento měsíc',
    missingRate:
      'Některé účty v EUR nebo USD v součtech chybí, protože k nim není kurz ČNB.',
    chartSoon: 'Graf se začne plnit příští měsíc.',
    noEntries:
      'Zatím žádné transakce. První přidáte tlačítkem +, zabere to asi pět vteřin.',
    setup: {
      title: 'První kroky',
      lead: (done: number, all: number) =>
        `Hotovo ${done} z ${all}. Pár minut teď vám později ušetří psaní.`,
      done: 'Hotovo',
      accounts: {
        title: 'Přidejte účty',
        hint: 'Běžný účet, spoření, karty',
      },
      investments: {
        title: 'Přidejte investice',
        hint: 'Portfolio, fondy, krypto, penze',
      },
      budgets: {
        title: 'Nastavte rozpočty',
        hint: 'Měsíční limity na to, za co utrácíte',
      },
      recurring: {
        title: 'Přidejte pravidelné platby',
        hint: 'Nájem, předplatné, výplata',
      },
    },
  },
  accounts: {
    title: 'Účty',
    summary: (n: number, currencies: string[]) =>
      `${n === 1 ? '1 účet' : n <= 4 ? `${n} účty` : `${n} účtů`} · ${currencies.join(', ')}`,
    emptyTitle: 'Zatím žádné účty',
    emptyBody:
      'Přidejte běžný účet, kartu, spoření i investice. Každý účet může být v CZK, EUR nebo USD.',
    add: 'Přidat účet',
    addTitle: 'Nový účet',
    editTitle: 'Upravit účet',
    detailTitle: 'Účet',
    backToList: 'Zpět na Účty',
    balanceTrend: 'Vývoj zůstatku',
    valueTrend: 'Vývoj hodnoty',
    balanceName: 'Zůstatek',
    valueName: 'Hodnota',
    netWorth: 'Čisté jmění',
    assets: 'Majetek',
    debts: 'Dluhy',
    groups: {
      everyday: 'Každodenní',
      savings: 'Spoření',
      investments: 'Investice',
      retirement: 'Penzijní',
    },
    types: {
      checking: 'Běžný účet',
      credit_card: 'Kreditní karta',
      savings: 'Spořicí účet',
      brokerage: 'Brokerský účet',
      crypto: 'Kryptoměna',
      managed_fund: 'Podílový fond',
      private_debt: 'Private debt',
      retirement: 'Penzijní spoření',
    },
    fields: {
      everyday: 'Počítat do peněz na každý den',
      everydayHint:
        'Přehled sčítá účty, ze kterých běžně žijete. Dluh na kartě se odečte.',
      name: 'Název',
      namePlaceholder: 'Např. Běžný účet',
      type: 'Typ',
      currency: 'Měna',
      opening: 'Počáteční zůstatek',
      openingDebt: 'Počáteční dluh',
      openingValue: 'Počáteční hodnota',
      openingHint:
        'Zůstatek ke dni níže. Pozdější pohyby přidáte jako transakce.',
      openingDebtHint: 'Kolik na kartě dlužíte ke dni níže, jako kladné číslo.',
      openingValueHint:
        'Hodnota ke dni níže. Další hodnoty zadáte jednou měsíčně.',
      privateDebtHint:
        'Peníze, které jste půjčili přímo nebo přes fond. Zadejte, jakou mají hodnotu teď, bez toho, co už se vrátilo.',
      openedOn: 'Ke dni',
      currencyFixed: (currency: string) => `V ${currency}. Měnu změnit nejde.`,
      iconFrom: 'Ikona účtu',
      iconSet: 'Ze sady',
      iconWebsite: 'Z webu',
      ownPicture: 'Nahrát',
      website: 'Adresa webu',
      websiteNote:
        'Ikonu webu načteme jednou a uložíme si kopii. O vašem účtu se nic neodešle.',
      websiteMissing: 'Zadejte adresu webu.',
      websiteFailed: 'Ikonu se nepodařilo načíst. Nahrajte obrázek.',
      websiteTooMany:
        'Pro teď je pokusů dost. Zkuste to za hodinu, nebo nahrajte obrázek.',
      loadIcon: 'Načíst ikonu',
      iconOf: (website: string) => `Ikona z ${website}`,
      picture: 'Obrázek, třeba logo banky',
      choosePicture: 'Vybrat obrázek',
      pictureInvalid: 'Obrázek se nepodařilo načíst. Zkuste PNG nebo JPEG.',
      pictureOf: (name: string) => `Obrázek účtu ${name}`,
      otherPictures: 'Z vašich dalších účtů',
    },
    balance: 'Zůstatek dnes',
    ofAssets: (share: string) => `${share} majetku`,
    lessThan: (share: string) => `< ${share}`,
    thisYear: (change: string) => `${change} letos`,
    /** "Hodnota za říjen": an investment's value carried from an earlier month. */
    valueOf: (month: string) =>
      `Hodnota za ${month.toLocaleLowerCase('cs-CZ')}`,
    transactionsTitle: 'Transakce',
    noTransactions: 'Zatím žádné transakce. Přidejte první tlačítkem +.',
    changeType: {
      toValues:
        'Hodnotu účtu budete zadávat každý měsíc. Minulé měsíce si nechají své zůstatky a transakce už je nezmění.',
      toTransactions:
        'Zůstatek se bude počítat z počátečního zůstatku a transakcí. Zadané hodnoty zůstanou uložené, ale nepoužijí se.',
      question: (before: string, after: string) =>
        `Zůstatek se tím změní z ${before} na ${after}. Nic se nesmaže, takže typ můžete vrátit.`,
      confirm: 'Změnit typ',
      recurring: (names: string[]) =>
        `Účet má aktivní pravidelné platby: ${names.join(', ')}. Nejdřív je ukončete, nebo přesuňte na jiný účet.`,
    },
    deletedAccount: 'Smazaný účet',
    delete: {
      title: 'Smazat účet?',
      button: 'Smazat účet',
      goes: (d: {
        transactions: number
        values: number
        recurring: number
      }) => {
        const parts = [
          d.transactions &&
            count(d.transactions, 'transakce', 'transakce', 'transakcí'),
          d.values &&
            count(
              d.values,
              'měsíční hodnota',
              'měsíční hodnoty',
              'měsíčních hodnot',
            ),
          d.recurring &&
            count(
              d.recurring,
              'pravidelná platba',
              'pravidelné platby',
              'pravidelných plateb',
            ),
        ].filter(Boolean)
        const list = new Intl.ListFormat('cs').format(parts as string[])
        return `Smaže se účet${list && ` a s ním ${list}`}. Může se změnit minulé čisté jmění, útraty i příjmy.`
      },
      stays: (n: number) =>
        `${count(n, 'převod', 'převody', 'převodů')} s vašimi dalšími účty ${n >= 2 && n <= 4 ? 'zůstanou' : 'zůstane'} u nich, takže se jejich zůstatky nezmění.`,
      forGood: 'Smazání nejde vrátit.',
      typeName: (name: string) => `Pro potvrzení napište „${name}“`,
      wrongName: 'Tohle není název účtu.',
    },
    archivedNote:
      'Do archivovaného účtu nejde zapisovat nové transakce. Historie zůstává a účet se nepočítá do čistého jmění.',
    archivedCounted:
      'Do archivovaného účtu nejde zapisovat nové transakce. Historie zůstává a účet se dál počítá do čistého jmění.',
    includeArchived: 'Započítat archivované účty',
    includeArchivedHint: 'Do čistého jmění a jeho grafů.',
    withArchived: (n: number) =>
      `Včetně ${n === 1 ? 'archivovaného účtu' : `${n} archivovaných účtů`}`,
    archivingLeaves: (amount: string) =>
      `Zůstatek účtu je ${amount}. Po archivaci se přestane počítat do čistého jmění a jeho grafů. Útraty a příjmy z něj v součtech zůstanou.`,
  },
  // The user's own order of accounts (MON-72).
  order: {
    change: 'Změnit pořadí',
    title: 'Pořadí účtů',
    accountsHint:
      'Přetáhněte účet, nebo použijte šipky. Stejné pořadí mají i seznamy, kde účet vybíráte.',
    overviewHint: (n: number) =>
      `Přetáhněte účet, nebo použijte šipky. Přehled ukazuje prvních ${n}.`,
    notShown: 'Na Přehledu se neukazují',
    automatic: 'Automaticky',
    up: (name: string) => `Posunout ${name} výš`,
    down: (name: string) => `Posunout ${name} níž`,
    place: (name: string, place: number, all: number) =>
      `${name}: ${place}. z ${all}`,
  },
  categories: {
    title: 'Kategorie',
    subtitle: 'Výdaje a příjmy',
    expense: 'Výdaje',
    income: 'Příjmy',
    add: 'Přidat kategorii',
    addTitle: 'Nová kategorie',
    editTitle: 'Upravit kategorii',
    kind: 'Druh',
    name: 'Název',
    namePlaceholder: 'Např. Potraviny',
    icon: 'Ikona',
    duplicate: 'Kategorie s tímto názvem už existuje.',
    emptyExpense: 'Zatím žádné kategorie výdajů.',
    emptyIncome: 'Zatím žádné kategorie příjmů.',
    kindFixed: 'Druh kategorie po založení změnit nejde.',
    parent: 'Patří pod',
    noParent: 'Žádnou, je hlavní',
    mainColor: (main: string) => `Stejná barva jako ${main}`,
    mainColorHint: 'Mění se s hlavní kategorií.',
    hasSubcategories: 'Má podkategorie, proto zůstává hlavní.',
    archivedWith: (main: string) =>
      `Je archivovaná s hlavní kategorií ${main}. Obnovíte je společně.`,
    archiveAll: (n: number) =>
      `${n >= 2 && n <= 4 ? 'Archivují' : 'Archivuje'} se i ${count(n, 'podkategorie', 'podkategorie', 'podkategorií')}. Transakce zůstanou.`,
    archiveAllConfirm: 'Archivovat vše',
  },
  plan: {
    title: 'Plán',
    subtitle: 'Rozpočty, platby a odhady',
    view: 'Zobrazení plánu',
    budgets: 'Rozpočty',
    calendar: 'Kalendář',
    forecasts: 'Odhady',
  },
  forecasts: {
    emptyTitle: 'Vyšlo by něco jiného levněji?',
    empty:
      'Vyberte kategorii, období a cenu, se kterou ji chcete porovnat. Podle toho, co utrácíte, odhad ukáže, jestli se to vyplatí.',
    states: {
      too_early: 'Zatím nelze říct',
      on_track: 'Vychází to',
      too_close: 'Je to těsné',
      not_working_out: 'Nevychází to',
      paid_off: 'Vyplatilo se to',
      not_paid_off: 'Nevyplatilo se to',
    },
    // After the large figure: "1 250 Kč asi ušetříte".
    words: {
      too_early: 'zatím utraceno',
      on_track: 'asi ušetříte',
      too_close: 'asi celkem',
      not_working_out: 'asi proděláte',
      paid_off: 'ušetřeno',
      not_paid_off: 'proděláno',
      over: 'už navíc',
    },
    startsOn: (day: string) => `Začíná ${day}.`,
    waits: (days: number, day: string) =>
      `Odhad začne po ${days} dnech, ${day}.`,
    between: (from: string, to: string, day: string) =>
      from === to
        ? `Asi ${from} do ${day}, pokud tempo vydrží.`
        : `Mezi ${from} a ${to} do ${day}, pokud tempo vydrží.`,
    close: (saving: string, losing: string, day: string) =>
      `Do ${day} to může skončit kdekoli mezi úsporou ${saving} a ztrátou ${losing}.`,
    // The name stands in brackets, where it needs no other form.
    reached: (cost: string, name: string, days: number) =>
      `Útrata dosáhla ${cost} (${name}) ${
        days === 0
          ? 'poslední den.'
          : `a do konce ${days >= 2 && days <= 4 ? 'zbývají' : 'zbývá'} ${count(days, 'den', 'dny', 'dní')}.`
      }`,
    final: (spent: string, cost: string, name: string) =>
      `Utratili jste ${spent} místo ${cost} (${name}).`,
    chart: (name: string) => `${name}: útrata den po dni`,
    day: 'Den',
    spent: 'Utraceno',
    forecast: 'Odhad',
    range: 'Pravděpodobné rozmezí',
    likely: (from: string, to: string) =>
      from === to ? `asi ${from}` : `asi ${from} až ${to}`,
    about: (amount: string) => `asi ${amount}`,
    pace: 'Vaše tempo',
    youSpend: 'Utrácíte',
    youSpent: 'Utráceli jste',
    breakEven: 'Bod zvratu',
    aMonth: (amount: string) => `${amount} měsíčně`,
    unknown: 'Zatím neznámé',
    room: (left: string, more: number | null) =>
      `Můžete utratit ještě ${left}${
        more
          ? `, asi ${count(more, 'nákup', 'nákupy', 'nákupů')} jako dosud,`
          : ''
      } a pořád se to vyplatí.`,
    cheaper: (name: string) => `Tentokrát vyšlo levněji: ${name}.`,
    next: (day: string) => `Další kolo začíná ${day}.`,
    once: 'Tento odhad se neopakuje.',
    purchases: 'Nákupy',
    bought: (n: number) => count(n, 'nákup', 'nákupy', 'nákupů'),
    noPurchases: 'Zatím žádný nákup.',
    others: 'Další odhady',
    past: 'Minulá kola',
    earlier: 'Starší kola',
    add: 'Nový odhad',
    edit: 'Upravit',
    editTitle: 'Upravit odhad',
    name: 'Název',
    namePlaceholder: 'Např. Jízdenky místo kupónu',
    follow: 'Sledovaná kategorie',
    followHint: 'Hlavní kategorie zahrnuje i své podkategorie.',
    choose: 'Vyberte…',
    comparedWith: 'S čím porovnat',
    comparedWithPlaceholder: 'Např. Roční kupón',
    cost: 'Cena k porovnání (CZK)',
    costHint: 'Nová cena platí od současného kola dál.',
    start: 'Začátek',
    startHint: 'Počítají se i nákupy, které od té doby máte zapsané.',
    months: 'Počet měsíců',
    repeats: 'Po skončení začít znovu',
    recalculates: 'Přepočítají se i skončená kola.',
    noCategories: 'Odhad sleduje kategorii výdajů. Nejdřív nějakou přidejte.',
    nameMissing: 'Vyplňte název.',
    categoryMissing: 'Vyberte kategorii.',
    comparedWithMissing: 'Vyplňte, s čím ji porovnat.',
    costMissing: 'Zadejte cenu vyšší než nula.',
    save: 'Uložit odhad',
    delete: 'Smazat odhad',
    saved: 'Odhad uložen',
    same: 'Nic se nezměnilo',
    deleted: 'Odhad smazán',
    missingRate:
      'Některé nákupy v EUR nebo USD nejde přepočítat, protože chybí kurz ČNB. Odhad je zatím nezahrnuje.',
  },
  recurring: {
    previous: 'Předchozí měsíc',
    next: 'Další měsíc',
    weekdays: ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'],
    dayPayments: (n: number) =>
      n === 1 ? '1 platba' : n <= 4 ? `${n} platby` : `${n} plateb`,
    legend: 'Platba',
    unconfirmed: 'Nepotvrzeno',
    confirmed: 'Potvrzeno',
    skipped: 'Přeskočeno',
    waiting: 'Čeká na potvrzení',
    nothingOn: 'Na tento den nic nepřipadá.',
    out: 'Platby a převody',
    income: 'Příjmy',
    missingRate:
      'Některou částku v EUR nebo USD nejde přepočítat, protože chybí kurz ČNB. Součet ji nezahrnuje.',
    all: 'Pravidelné platby',
    add: 'Přidat platbu',
    emptyTitle: 'Zatím žádné pravidelné platby',
    emptyBody:
      'Přidejte nájem, předplatné, výplatu nebo převod na spoření. V den splatnosti je potvrdíte jedním klepnutím.',
    noAccounts: 'Nejdřív si v Účtech založte účet.',
    /** By whole months; whole years are said in years. */
    every: (months: number) => {
      const years = months % 12 === 0
      const n = years ? months / 12 : months
      if (n === 1) return years ? 'Každý rok' : 'Každý měsíc'
      if (n <= 4) return `Každé ${n} ${years ? 'roky' : 'měsíce'}`
      return `Každých ${n} ${years ? 'let' : 'měsíců'}`
    },
    custom: 'Vlastní…',
    /** With the number and the unit after it: "Opakovat po 2 měsících". */
    customCount: 'Opakovat po',
    customUnit: 'Jednotka',
    units: {
      months: (n: number): string => (n === 1 ? 'měsíci' : 'měsících'),
      years: (n: number): string => (n === 1 ? 'roce' : 'letech'),
    },
    everyInvalid: 'Zadejte 1 až 120 měsíců, nebo 1 až 10 let.',
    dueOn: (day: string) => `Čeká od ${day}`,
    nextOn: (day: string) => `Příště ${day}`,
    confirm: 'Potvrdit',
    other: 'Jiná částka',
    skip: 'Tento měsíc přeskočit',
    unskip: 'Vrátit',
    /** After a button's own words, for screen readers: which payment it is about. */
    about: (name: string, day: string) => ` ${name}, ${day}`,
    archived:
      'Účet nebo kategorie je v archivu. V Plánu u platby vyberte jiné, nebo ji ukončete.',
    skippedToast: (name: string) => `Přeskočeno: ${name}`,
    confirmTitle: 'Potvrdit platbu',
    amount: (currency: string) => `Částka (${currency})`,
    paidOn: 'Datum',
    onlyThisTime: 'Změna platí jen pro tento měsíc.',
    newTitle: 'Nová pravidelná platba',
    editTitle: 'Upravit pravidelnou platbu',
    name: 'Název',
    namePlaceholder: 'Např. Nájem',
    choose: 'Vyberte',
    noCategories:
      'Pro tento typ zatím nemáte kategorii. Přidejte ji v Kategoriích.',
    repeat: 'Opakování',
    firstOn: 'Poprvé',
    nextDue: 'Příští termín',
    dayHint: 'V kratším měsíci připadne na jeho poslední den.',
    dateTooEarly: (day: string) => `Zadejte den od ${day}.`,
    automatic: 'Potvrzovat automaticky',
    automaticHint: 'Pro platby, které mají vždy stejnou částku.',
    automaticTime: 'Čas v den splatnosti',
    automaticTimeHint: 'V poledne, pokud ho nezměníte.',
    timeInvalid: 'Zadejte čas, například 14:30.',
    /** On a payment; without a time when it is noon. */
    automaticAt: (time: string | null) =>
      time === null ? 'Automaticky' : `Automaticky · ${time}`,
    save: 'Uložit platbu',
    saved: 'Platba uložena',
    end: 'Ukončit platbu',
    endHint: 'Potvrzené transakce zůstanou.',
    ended: (name: string) => `Ukončeno: ${name}`,
    upcoming: 'Nadcházející',
    /** Účty: "+7 500 Kč každý měsíc", the transfers that arrive. */
    everyMonth: (amount: string) => `${amount} každý měsíc`,
  },
  budgets: {
    summary: (month: string) =>
      `Rozpočet na ${month.toLocaleLowerCase('cs-CZ')}`,
    /** "3 610 Kč / z 3 800 Kč". */
    of: (budget: string) => `z ${budget}`,
    spentOf: (budget: string) => `utraceno z ${budget}.`,
    left: 'Zbývá',
    leftFor: (days: number) =>
      days === 0
        ? 'na dnešek.'
        : days === 1
          ? 'do zítřka.'
          : days <= 4
            ? `na další ${days}\u00a0dny.`
            : `na dalších ${days}\u00a0dní.`,
    overBy: 'To je přes rozpočet o',
    leftWord: 'zbývá',
    overWord: 'přes',
    today: 'Dnes',
    daysToGo: (days: number) =>
      days === 0
        ? 'poslední den měsíce'
        : `${days === 1 ? '1 den' : days <= 4 ? `${days} dny` : `${days} dní`} do konce`,
    over: (amount: string) => `o ${amount} přes`,
    fast: 'Rychlejší tempo',
    without: 'Bez rozpočtu',
    withoutSpent: (amount: string) =>
      `Utraceno ${amount}. Do rozpočtu se nepočítá.`,
    others: 'Ostatní',
    block: (name: string, amount: string, over: string | null) =>
      over === null
        ? `${name}: ${amount}`
        : `${name}: ${amount}, o ${over} přes`,
    blockOf: (block: string, parts: string[]) =>
      `${block} (${parts.join('; ')})`,
    nothingSpent: 'Zatím nic neutraceno',
    emptyTitle: 'Zatím žádné rozpočty',
    toCategories: 'Přidat kategorii',
    missingRate:
      'Některé útraty v EUR nebo USD nejde přepočítat, protože chybí kurz ČNB. Rozpočty je zatím nezahrnují.',
    open: 'Rozpočty',
    hint: 'Klepnutím rozpočet změníte. Útraty v eurech a dolarech se počítají denním kurzem ČNB.',
    partly: 'Bez podkategorií, které jsou v rozpočtu',
    addTo: 'Přidat do rozpočtu',
    coversWithout: (name: string, without: string[]) =>
      `${name} (kromě: ${without.join(', ')})`,
    noCovers: 'Bez kategorií. Částka se dál počítá.',
    empty: 'Zatím žádný rozpočet. Nastavte, kolik chcete za měsíc utratit.',
    noCategories:
      'Rozpočet zahrnuje kategorie výdajů. Nejdřív nějakou přidejte.',
    add: 'Nový rozpočet',
    addTitle: 'Nový rozpočet',
    editTitle: 'Upravit rozpočet',
    name: 'Název',
    namePlaceholder: 'Např. Večery venku',
    amount: 'Částka na měsíc (CZK)',
    amountHint: (month: string) =>
      `Platí od měsíce ${month.toLocaleLowerCase('cs-CZ')} dál. Dřívější měsíce se nezmění.`,
    categories: 'Kategorie',
    searchCategories: 'Hledat kategorii',
    noMatch: 'Žádná kategorie neodpovídá.',
    withSubs: 'Se všemi podkategoriemi',
    withMain: (main: string) => `Zahrnuto s kategorií ${main}`,
    inOther: (budget: string) => `V rozpočtu ${budget}`,
    inOtherWith: (budget: string, main: string) =>
      `V rozpočtu ${budget}, s kategorií ${main}`,
    movesFrom: (budget: string) => `Přesune se z rozpočtu ${budget}`,
    takenFrom: (budget: string) => `Vyjme se z rozpočtu ${budget}`,
    nameMissing: 'Zadejte název.',
    amountMissing: 'Zadejte částku větší než nula.',
    categoryMissing: 'Vyberte aspoň jednu kategorii.',
    save: 'Uložit rozpočet',
    saved: 'Rozpočet uložen',
    same: 'Beze změny',
    delete: 'Smazat rozpočet',
    deleted: 'Rozpočet smazán',
  },
  charts: {
    monthColumn: 'Měsíc',
    title: 'Grafy',
    subtitle: 'Trendy a srovnání',
    emptyTitle: 'Zatím není co kreslit',
    emptyBody:
      'Grafy čistého jmění, zůstatků a kategorií se objeví, až v Účtech přidáte první účet.',
    range: 'Období',
    all: 'Vše',
    months: (n: number) =>
      n === 1 ? '1 měsíc' : n <= 4 ? `${n} měsíce` : `${n} měsíců`,
    covers: (n: number) =>
      `Grafy zatím pokrývají ${n === 1 ? '1 měsíc' : n <= 4 ? `${n} měsíce` : `${n} měsíců`}.`,
    netWorth: 'Čisté jmění',
    /** The net worth card (MON-119). */
    worth: {
      show: 'Co ukázat',
      accounts: 'Účty',
      byAccount: 'Čisté jmění podle účtů',
      period: 'Období čistého jmění',
      /** Short on phones, whole elsewhere and for screen readers. */
      periods: {
        1: { short: '1M', long: '1 měsíc' },
        3: { short: '3M', long: '3 měsíce' },
        6: { short: '6M', long: '6 měsíců' },
        12: { short: '1R', long: '1 rok' },
        all: { short: 'Vše', long: 'Vše' },
        custom: { short: 'Dny', long: 'Vlastní' },
      },
      from: 'Od',
      to: 'Do',
      in: (period: string) => `za ${period}`,
      since: (day: string) => `od ${day}`,
      added: (amount: string) => `, z toho ${amount} z přidaných účtů`,
      on: (day: string) => `${day}: `,
      dayColumn: 'Den',
      list: 'Účty v grafu',
      notYet: 'zatím nepřidaný',
      tooShort: 'Graf se ukáže, až bude mít aspoň dva dny.',
      failed: 'Období se nepodařilo načíst. Zkuste to znovu.',
      note: (currency: string) =>
        `Investice a penze se mezi zadanými hodnotami mění rovnoměrně. ${
          currency === 'CZK'
            ? 'Účty v EUR a USD jsou přepočtené kurzem ČNB daného dne.'
            : `Částky v ${currency} jsou přepočtené kurzem ČNB daného dne, takže se mění i s kurzem.`
        }`,
    },
    estimatedNote: 'Některé částky jsou přepočtené posledním známým kurzem.',
    missingNote:
      'Některé částky v EUR nebo USD nejde přepočítat, protože chybí kurz ČNB. Součty a grafy je zatím nezahrnují.',
    spendingByMonth: 'Výdaje po měsících',
    spendingOf: (category: string) => `Výdaje po měsících: ${category}`,
    category: 'Kategorie výdajů',
    /** What went straight to a main category that has subcategories. */
    direct: 'Bez podkategorie',
    parts: (category: string) => `Podkategorie: ${category}`,
    wholeCategory: 'Vše',
    allSpending: 'Všechny výdaje',
    spending: 'Výdaje',
    average: (n: number) => `Průměr ${n === 1 ? '1 měsíce' : `${n} měsíců`}`,
    averageIs: (average: string, value: string) => `${average}: ${value}`,
    currentMonthNote: 'Poslední měsíc je zatím neúplný.',
    vsAverage: (month: string) => `${month} vs. váš průměr`,
    averageShort: (value: string) => `průměr ${value}`,
    newSpending: 'nové',
    noSpending: 'Tento měsíc zatím žádné výdaje.',
    noSpendingYet: 'Zatím žádné výdaje.',
    noHistory: 'Průměr se ukáže, až bude za sebou aspoň jeden celý měsíc.',
    incomeVsSpending: 'Příjmy a výdaje',
    income: 'Příjmy',
    totalFor: (months: string) => `Celkem za ${months}`,
    saved: 'Ušetřeno',
    savedShare: (percent: string) => `, to je ${percent} příjmů.`,
    overspent: 'Utraceno o',
    overspentRest: 'víc, než přišlo.',
    // "za listopad": the accusative equals the nominative for Czech month names, so the plain
    // lower-case name is correct; the locative ("v říjnu") is not, so it is avoided.
    spentIn: (month: string) => `Výdaje za ${month.toLocaleLowerCase('cs-CZ')}`,
    seeCharts: 'Grafy',
  },
  color: 'Barva',
  colors: {
    terra: 'Terakotová',
    sage: 'Šalvějová',
    ochre: 'Okrová',
    plum: 'Švestková',
    slate: 'Břidlicová',
    clay: 'Hnědá',
    stone: 'Šedá',
    teal: 'Tyrkysová',
    olive: 'Olivová',
    rose: 'Růžová',
    sky: 'Blankytná',
    indigo: 'Indigová',
  },
  iconPicker: {
    search: 'Hledat ikonu',
    searchIn: 'Například nájem nebo káva',
    none: 'Žádná ikona neodpovídá. Zkuste jiné slovo.',
  },
  // What else the search for an icon finds it by.
  iconWords: {
    wallet: 'peníze hotovost účet běžný',
    card: 'kreditní debetní banka placení',
    cash: 'peníze hotovost výplata mzda příjem',
    coin: 'bitcoin krypto kryptoměna měna',
    euro: 'měna peníze cizí',
    piggy: 'spoření úspory rezerva',
    trend: 'investice akcie graf zisk',
    pie: 'fond portfolio investice podíl',
    bank: 'instituce stát úřad soud daně',
    safe: 'vklad rezerva bezpečí úspory',
    gold: 'zlato kov stříbro investice poklad',
    percent: 'úrok sleva cashback sazba výprodej',
    receipt: 'účet faktura daň poplatek výdaj',
    contract: 'dohoda dokument půjčka hypotéka papír',
    lend: 'půjčka dluh dar charita pomoc příspěvek',
    repeat: 'předplatné pravidelné převod směna',
    cart: 'potraviny jídlo supermarket obchod nákup',
    cutlery: 'restaurace jídlo oběd večeře stravování',
    cup: 'káva čaj kavárna pití snídaně',
    glass: 'víno alkohol bar hospoda pití pivo večírek',
    bag: 'nákupy oblečení obchod',
    shirt: 'oblečení móda šaty triko',
    box: 'balík zásilka doručení věci sklad',
    gift: 'narozeniny vánoce oslava překvapení',
    home: 'bydlení nájem hypotéka domácnost domov',
    key: 'nájem bydlení byt pronájem',
    building: 'kancelář firma nemovitost byt nájem hotel',
    sofa: 'nábytek gauč obývák vybavení',
    wrench: 'oprava nářadí servis údržba dílna',
    bolt: 'elektřina energie proud',
    drop: 'vodné služby topení koupelna',
    flame: 'plyn topení energie oheň',
    plant: 'zahrada květina příroda',
    paw: 'mazlíček zvíře pes kočka veterinář',
    car: 'vozidlo doprava řízení taxi',
    fuel: 'benzín nafta tankování palivo doprava',
    train: 'doprava mhd tramvaj metro železnice cestování',
    bus: 'doprava mhd trolejbus autokar meziměstský cestování',
    bike: 'cyklistika sport doprava',
    plane: 'let dovolená cestování letiště',
    suitcase: 'dovolená cestování výlet hotel zavazadlo',
    globe: 'svět cestování internet služby zahraničí',
    heart: 'zdraví láska péče charita vztah',
    medical: 'zdraví lékař doktor nemocnice zubař',
    pill: 'léky lékárna zdraví vitamíny',
    scissors: 'kadeřník holič vlasy krása péče',
    dumbbell: 'posilovna sport fitness cvičení',
    people: 'rodina přátelé vztah skupina',
    pram: 'miminko dítě děti',
    umbrella: 'pojištění penze důchod déšť',
    shield: 'pojištění ochrana bezpečí',
    briefcase: 'práce zaměstnání plat výplata podnikání',
    school: 'škola vzdělávání studium univerzita kurz',
    book: 'čtení vzdělávání knihovna časopis',
    laptop: 'počítač elektronika software práce',
    phone: 'mobil tarif elektronika volání',
    cloud: 'software internet hosting předplatné služby',
    gamepad: 'hry hraní zábava konzole',
    ticket: 'kino divadlo koncert kultura zábava lístek',
    music: 'hudba koncert streamování nástroj zábava',
    camera: 'fotky koníček elektronika film',
    tag: 'cena ostatní sleva',
    star: 'oblíbené zvláštní přání',
    flag: 'cíl země',
    dots: 'ostatní další různé zbytek',
  },
  iconGroups: {
    money: 'Peníze',
    food: 'Jídlo a nákupy',
    home: 'Domov',
    travel: 'Cestování',
    health: 'Zdraví a rodina',
    work: 'Práce a volný čas',
    other: 'Ostatní',
  },
  icons: {
    wallet: 'Peněženka',
    card: 'Platební karta',
    cash: 'Bankovka',
    coin: 'Mince',
    euro: 'Euro',
    piggy: 'Prasátko',
    trend: 'Růst',
    pie: 'Koláč',
    bank: 'Banka',
    safe: 'Trezor',
    gold: 'Zlaté cihly',
    percent: 'Procento',
    receipt: 'Účtenka',
    contract: 'Smlouva',
    lend: 'Ruka s mincí',
    repeat: 'Opakování',
    cart: 'Košík',
    cutlery: 'Příbor',
    cup: 'Hrnek',
    glass: 'Sklenice',
    bag: 'Taška',
    shirt: 'Tričko',
    box: 'Krabice',
    gift: 'Dárek',
    home: 'Dům',
    key: 'Klíč',
    building: 'Budova',
    sofa: 'Pohovka',
    wrench: 'Klíč na matice',
    bolt: 'Blesk',
    drop: 'Kapka vody',
    flame: 'Plamen',
    plant: 'Rostlina',
    paw: 'Tlapka',
    car: 'Auto',
    fuel: 'Čerpací stojan',
    train: 'Vlak',
    bus: 'Autobus',
    bike: 'Kolo',
    plane: 'Letadlo',
    suitcase: 'Kufr',
    globe: 'Zeměkoule',
    heart: 'Srdce',
    medical: 'Zdravotnický kříž',
    pill: 'Pilulka',
    scissors: 'Nůžky',
    dumbbell: 'Činka',
    people: 'Lidé',
    pram: 'Kočárek',
    umbrella: 'Deštník',
    shield: 'Štít',
    briefcase: 'Aktovka',
    school: 'Promoční čepice',
    book: 'Kniha',
    laptop: 'Notebook',
    phone: 'Telefon',
    cloud: 'Mrak',
    gamepad: 'Herní ovladač',
    ticket: 'Vstupenka',
    music: 'Nota',
    camera: 'Fotoaparát',
    tag: 'Štítek',
    star: 'Hvězda',
    flag: 'Vlajka',
    dots: 'Tři tečky',
  },
  auth: {
    signInTitle: 'Přihlášení',
    signInLead: 'Přihlaste se přístupovým klíčem uloženým v tomto zařízení.',
    signInButton: 'Přihlásit se přístupovým klíčem',
    signInFailed: 'Přihlášení se nepovedlo. Zkuste to znovu.',
    inviteOnly: 'Nemáte účet? Moneyverse je jen na pozvánku.',
    signOut: 'Odhlásit se',
    inviteTitle: 'Pozvánka',
    inviteHeading: 'Pozvánka do moneyverse',
    inviteLead:
      'Vytvořte si přístupový klíč. Uloží se v tomto zařízení (nebo ve správci hesel) a budete se jím přihlašovat místo hesla.',
    inviteButton: 'Vytvořit přístupový klíč',
    inviteFailed:
      'Přístupový klíč se nepodařilo vytvořit. Pozvánka mohla vypršet nebo už byla použita.',
    inviteIncomplete:
      'Odkaz pozvánky je neúplný. Otevřete celý odkaz, který jste dostali.',
  },
}
