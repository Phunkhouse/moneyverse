'use client'

import { useState, type ComponentProps } from 'react'
import type { IconName } from '@/server/money/types.ts'
import { defaultAccountLook } from '@/server/money/types.ts'
import { Brand, Mark } from '@/ui/brand/Brand.tsx'
import { ColumnChart, LineChart, PairedBars } from '@/ui/charts/Chart.tsx'
import { Downhill } from '@/ui/charts/Downhill.tsx'
import { ForecastChart } from '@/ui/charts/ForecastChart.tsx'
import {
  SpendingBlocks,
  type SpendingBlock,
} from '@/ui/charts/SpendingBlocks.tsx'
import { useWords } from '#words'
import {
  AccountLookPicker,
  AccountMark,
  ActionChip,
  AmountField,
  Banner,
  Button,
  Card,
  CheckList,
  ChoiceCards,
  ChoiceChips,
  CountField,
  DateLeaf,
  Disclosure,
  EmptyState,
  Figure,
  FileField,
  FoldRow,
  IconButton,
  IconPicker,
  Money,
  Note,
  OrderList,
  PictureBadge,
  Row,
  RowList,
  SearchField,
  Segmented,
  Select,
  Sheet,
  Skeleton,
  SkeletonBox,
  SkeletonRows,
  SpotIcon,
  Switch,
  Tag,
  TextField,
  TimeField,
  ThemeMenu,
} from '@/ui/kit/index.ts'
import { ClockIcon, ListIcon, PlanIcon, PlusIcon } from '@/ui/kit/icons.tsx'
import { addDays } from '@/server/money/calendar.ts'
import { TREND_DAYS } from '@/server/money/everyday.ts'
import { BalanceLine } from '../../(app)/_days/BalanceLine.tsx'
import { AppearanceSetting } from '../../(app)/_theme/AppearanceSetting.tsx'
import styles from './KitGallery.module.scss'

// Invented sample values only (public repository).
/** Balances by day in whole crowns, the last one today. */
const balances: { title: string; crowns: number[] }[] = [
  {
    title: 'Běžné dny',
    crowns: [
      89_690, 86_730, 86_730, 86_340, 85_100, 84_540, 81_190, 78_910, 77_720,
      77_720, 76_980, 75_360, 73_470, 72_830,
    ],
  },
  {
    title: 'Dnes beze změny',
    crowns: [
      89_690, 86_730, 86_730, 86_340, 85_100, 84_540, 81_190, 78_910, 77_720,
      77_720, 76_980, 75_360, 73_470, 73_470,
    ],
  },
  {
    title: 'Výplata',
    crowns: [
      45_200, 44_100, 43_800, 42_300, 41_900, 41_900, 40_600, 39_890, 39_890,
      91_890, 91_170, 89_690, 88_200, 87_950,
    ],
  },
  {
    title: 'Jeden malý nákup',
    crowns: [
      ...Array<number>(9).fill(120_000),
      ...Array<number>(5).fill(119_800),
    ],
  },
  {
    title: 'Pod nulou',
    crowns: [
      4_200, 3_100, 2_500, 900, -400, -1_200, -1_200, -2_900, -3_400, -3_400,
      -4_100, -5_800, -6_200, -7_050,
    ],
  },
  {
    title: 'Devět dní',
    crowns: [
      50_000, 49_200, 49_200, 47_800, 47_100, 46_900, 45_000, 44_600, 44_100,
    ],
  },
  { title: 'Tři dny', crowns: [20_000, 19_400, 18_900] },
  { title: 'První den', crowns: [18_500] },
]
/** On white, filled, a rounded app icon and a wide wordmark: on white, as stored pictures are. */
const logos = [
  '<circle cx="12" cy="12" r="7" fill="none" stroke="#111" stroke-width="3"/><path d="M12 5v14" stroke="#111" stroke-width="3"/>',
  '<rect width="24" height="24" fill="#1f3a5f"/><path d="M5 12h3.5v7H5zM10.25 8h3.5v11h-3.5zM15.5 5H19v14h-3.5z" fill="#fff"/>',
  '<rect width="24" height="24" rx="5.5" fill="#0b7a5b"/><path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#fff" stroke-width="2.6"/>',
  '<path d="M1 15V9l2.5 4L6 9v6M8.5 9h3.5M8.5 15H12M8.5 9v6M8.5 12h3M14 15V9l4 6V9M20.5 9v6H23" fill="none" stroke="#c2372e" stroke-width="1.5"/>',
].map(
  (drawing) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24"><rect width="24" height="24" fill="#fff"/>${drawing}</svg>`)}`,
)

const colours = [
  'bg',
  'panel',
  'surface',
  'surface-2',
  'line',
  'ink',
  'ink-2',
  'ink-3',
  'accent',
  'accent-soft',
  'pos',
  'pos-soft',
  'neg',
  'neg-soft',
  'warn',
  'warn-soft',
  'terra',
  'sage',
  'ochre',
  'plum',
  'slate',
  'clay',
  'stone',
  's1',
  's2',
  's3',
]

/** The board "Budget card · situations": the share of the budget left after each day of 30. */
const steady = [100, 97, 95, 94, 88, 88, 85, 84, 80, 78, 76, 72, 71]
const fast = [100, 97, 94, 93, 87, 87, 82, 80, 42, 39, 37, 33, 32, 29, 25, 24]
const downhills: {
  title: string
  left: number[]
  tone: ComponentProps<typeof Downhill>['tone']
  amount?: string
}[] = [
  { title: 'První den, nic neutraceno', left: [100, 100], tone: 'even' },
  { title: 'Nad rovnoměrným tempem', left: steady, tone: 'even' },
  { title: 'Moc rychle', left: fast, tone: 'below' },
  {
    title: 'Šetřivý měsíc, vysoká čára pod číslem',
    left: [...steady, ...Array(8).fill(70)],
    tone: 'even',
    amount: '1 048 950 Kč',
  },
  {
    title: 'Přes rozpočet',
    left: [...fast, 20, 17, 14, 12, 9, 7, 5, 2, 0, -2, -3],
    tone: 'over',
  },
  {
    title: 'Poslední den',
    left: [...fast, ...Array(14).fill(18), 16],
    tone: 'even',
  },
]

/** Spending that grows evenly to an amount in crowns, with a purchase every ten days. */
const spending = (days: number, crowns: number) =>
  Array.from(
    { length: days + 1 },
    (_, day) =>
      Math.round((Math.floor(day / 10) / Math.floor(days / 10 || 1)) * crowns) *
      100,
  )

const forecastCharts: (Pick<
  ComponentProps<typeof ForecastChart>,
  'spentByDay' | 'likely' | 'tone'
> & { title: string; finished?: boolean })[] = [
  {
    title: 'Ještě nezačal',
    spentByDay: [0],
    likely: null,
    tone: 'early',
  },
  {
    title: 'Popisek ceny až za dneškem',
    spentByDay: spending(20, 200),
    likely: null,
    tone: 'early',
  },
  {
    title: 'Vychází to',
    spentByDay: spending(200, 1_200),
    likely: { low: 180_000, mid: 220_000, high: 260_000 },
    tone: 'good',
  },
  {
    title: 'Cena jen v legendě, rozmezí ji hned přesáhne',
    spentByDay: spending(40, 1_500),
    likely: { low: 900_000, mid: 1_400_000, high: 2_400_000 },
    tone: 'bad',
  },
  {
    title: 'Cena jen v legendě, útrata ji přesáhla na začátku',
    spentByDay: spending(365, 12_000),
    likely: null,
    tone: 'bad',
    finished: true,
  },
]

const block = (
  name: string,
  icon: IconName,
  color: SpendingBlock['color'],
  crowns: number,
  over: number | null = null,
): SpendingBlock => ({
  id: name,
  name,
  icon,
  color,
  minor: crowns * 100,
  over: over === null ? null : over * 100,
})
const housing = block('Bydlení', 'home', 'terra', 23_750)
const food = block('Potraviny', 'cart', 'sage', 13_960)
const cafes = block('Kavárny a restaurace', 'cup', 'ochre', 5_120)
const fun = block('Zábava', 'ticket', 'plum', 4_380)
const spendings: {
  title: string
  blocks: SpendingBlock[]
  over?: number
}[] = [
  { title: 'Nic neutraceno', blocks: [] },
  { title: 'Jeden rozpočet', blocks: [food] },
  { title: 'Dva rozpočty', blocks: [food, cafes] },
  { title: 'Tři rozpočty', blocks: [housing, food, cafes] },
  { title: 'Čtyři rozpočty', blocks: [housing, food, cafes, fun] },
  {
    title: 'Přes rozpočet, víc než čtyři',
    over: 2_140,
    blocks: [
      housing,
      { ...food, over: 380_00 },
      { ...cafes, over: 150_00 },
      fun,
      block('Doprava', 'train', 'slate', 3_260),
      block('Zdraví', 'heart', 'rose', 2_410, 410),
    ],
  },
  {
    title: 'Malé vedle velké',
    blocks: [
      block('Bydlení', 'home', 'indigo', 48_000),
      block('Doprava', 'train', 'teal', 120),
      block('Zdraví', 'heart', 'sky', 35),
      block('Dárky', 'gift', 'olive', 9),
    ],
  },
  {
    title: 'Dlouhé názvy a částky',
    blocks: [
      block('Rekonstrukce rodinného domu', 'home', 'clay', 1_948_500),
      block('Nejdelší možný název rozpočtu', 'box', 'stone', 1_204_300),
      block('Mimoškolní volnočasové aktivity', 'school', 'rose', 1_020_000),
      block('Dovolená', 'plane', 'sky', 1_001_000),
    ],
  },
]

const periods = [
  { value: 'month', label: 'Měsíc' },
  { value: 'quarter', label: 'Čtvrtletí' },
  { value: 'year', label: 'Rok' },
] as const

export function KitGallery() {
  const { formatMoney, formatDate } = useWords()

  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month')
  const [busy, setBusy] = useState(false)
  const [chip, setChip] = useState('karta')
  const [card, setCard] = useState<'a' | 'b'>('a')
  const [ticked, setTicked] = useState<string[]>(['Jídlo'])
  const [icon, setIcon] = useState<IconName>('cart')
  const [look, setLook] = useState(defaultAccountLook('brokerage', 'USD'))
  const [sheet, setSheet] = useState(false)
  return (
    <main className={styles.page}>
      <div className={styles.head}>
        <Brand />
        <div className={styles.row}>
          <AppearanceSetting />
          <ThemeMenu />
        </div>
      </div>

      <section className={styles.section}>
        <h2>Značka</h2>
        <div className={styles.row}>
          <Mark size={96} />
          <Brand />
          <Brand size={38} fontSize="27px" />
        </div>
      </section>

      <section className={styles.section}>
        <h2>Barvy</h2>
        <div className={styles.swatches}>
          {colours.map((name) => (
            <div key={name}>
              <i style={{ background: `var(--${name})` }} />
              <code>--{name}</code>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2>Písmo a formáty</h2>
        <Card>
          <div className={styles.type}>
            <span className={styles.heroNum}>
              <Figure text={formatMoney(124_356_050, 'CZK')} />
            </span>
            <span style={{ fontSize: 'var(--fs-title)' }}>
              Titulek obrazovky
            </span>
            <span className="num" style={{ fontSize: 'var(--fs-lg)' }}>
              {formatMoney(1_680_100, 'CZK')} · {formatMoney(-4_250, 'EUR')} ·{' '}
              {formatMoney(129_900, 'USD')}
            </span>
            <span>Text, názvy transakcí · Velký nákup</span>
            <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--ink-2)' }}>
              Popisky a vedlejší text · {formatDate('2026-11-26')}
            </span>
            <span className={styles.label}>Štítky a osy</span>
          </div>
        </Card>
      </section>

      <section className={styles.section}>
        <h2>Tlačítka</h2>
        <div className={styles.grid}>
          <Card title="Varianty">
            <div className={styles.row}>
              <Button>Uložit</Button>
              <Button variant="ghost">Zrušit</Button>
              <Button variant="danger">Smazat</Button>
            </div>
          </Card>
          <Card title="Stavy">
            <div className={styles.row}>
              <Button disabled>Nedostupné</Button>
              <Button
                busy={busy}
                busyLabel="Ukládám…"
                onClick={() => {
                  setBusy(true)
                  setTimeout(() => setBusy(false), 1500)
                }}
              >
                Vyzkoušet načítání
              </Button>
            </div>
          </Card>
          <Card title="Ikonová tlačítka">
            <div className={styles.row}>
              <IconButton label="Všechny transakce">
                <ListIcon />
              </IconButton>
              <IconButton label="Historie">
                <ClockIcon />
              </IconButton>
              <IconButton soft label="Malé a měkké">
                <ListIcon />
              </IconButton>
              <IconButton label="Nedostupné" disabled>
                <ListIcon />
              </IconButton>
            </div>
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Ovládání a štítky</h2>
        <div className={styles.grid}>
          <Card title="Přepínač">
            <div className={styles.stack}>
              <Segmented
                label="Období"
                options={periods}
                value={period}
                onChange={setPeriod}
              />
              <Segmented
                label="Období (nedostupné)"
                options={periods}
                value="year"
                onChange={() => {}}
                disabled
              />
              <Switch label="Nastavení" hint="Uloží se hned." defaultChecked />
            </div>
          </Card>
          <Card title="Karty s vysvětlením">
            <ChoiceCards
              label="Začátek měsíce"
              options={[
                { value: 'a', label: 'Kalendářní měsíc', hint: 'Od prvního' },
                { value: 'b', label: 'Určitý den', hint: 'Třeba výplata' },
              ]}
              value={card}
              onValueChange={setCard}
            />
          </Card>
          <Card title="Čipy">
            <div className={styles.stack}>
              <ChoiceChips
                label="Účet"
                options={[
                  {
                    value: 'bezny',
                    label: 'Běžný účet',
                    icon: <SpotIcon name="wallet" tint="sage" />,
                  },
                  {
                    value: 'karta',
                    label: 'Karta',
                    icon: <PictureBadge src={logos[0]} tint="terra" />,
                  },
                  {
                    value: 'eur',
                    label: 'Cesty',
                    tag: 'EUR',
                    icon: <SpotIcon name="plane" tint="sky" />,
                  },
                  { value: 'bez', label: 'Bez ikony' },
                ]}
                value={chip}
                onValueChange={setChip}
              />
              <div className={styles.row}>
                <ActionChip>Zaplaceno</ActionChip>
                <ActionChip>Přeskočit</ActionChip>
              </div>
            </div>
          </Card>
          <Card title="Zaškrtávací seznam">
            <CheckList
              label="Kategorie"
              items={(['Jídlo', 'Restaurace', 'Zábava'] as const).map(
                (label, i) => ({
                  id: label,
                  label,
                  hint: [
                    'Se všemi podkategoriemi',
                    'Zahrnuto s kategorií Jídlo',
                    undefined,
                  ][i],
                  icon: (['cart', 'cutlery', 'ticket'] as const)[i],
                  tint: (['sage', 'ochre', 'plum'] as const)[i],
                  checked:
                    ticked.includes(label) ||
                    (i === 1 && ticked.includes('Jídlo')),
                  disabled: i === 1 && ticked.includes('Jídlo'),
                  nested: i === 1,
                }),
              )}
              onCheckedChange={(id, checked) =>
                setTicked((all) =>
                  checked ? [...all, id] : all.filter((one) => one !== id),
                )
              }
            />
          </Card>
          <Card title="Ikona kategorie">
            <IconPicker value={icon} onValueChange={setIcon} />
          </Card>
          <Card title="Ikona a barva účtu">
            <AccountLookPicker
              value={look}
              onIconChange={(icon) => setLook((l) => ({ ...l, icon }))}
              onColorChange={(color) => setLook((l) => ({ ...l, color }))}
            />
          </Card>
          <Card title="Účet v řádku: ikona nebo vlastní obrázek">
            <div className={styles.row}>
              <AccountMark account={{ id: 'kit', picture: null, ...look }} />
              {logos.map((src) => (
                <PictureBadge key={src} src={src} tint={look.color} />
              ))}
            </div>
          </Card>

          <Card title="Štítky">
            <div className={styles.row}>
              <Tag>Neutrální</Tag>
              <Tag tone="accent">Připravujeme</Tag>
              <Tag tone="done">+3,2 %</Tag>
              <Tag tone="attention">90 %</Tag>
              <Tag tone="problem">Překročeno</Tag>
            </div>
          </Card>
          <Card title="Textové pole">
            <div className={styles.stack}>
              <TextField label="Poznámka" placeholder="Např. oběd s kolegy" />
              <AmountField label="Částka" defaultValue={1234.5} />
              <AmountField
                label="Částka s chybou"
                defaultValue={-50}
                error="Dluh zadejte jako kladné číslo."
              />
              <CountField
                label="Počet měsíců"
                defaultValue={2}
                min={1}
                max={120}
              />
              <TimeField label="Čas" defaultValue="12:00" />
              <TextField
                label="Nedostupné"
                disabled
                defaultValue="Jen ke čtení"
                hint="Nápověda pod polem."
              />
            </div>
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Seznamy, částky a panel</h2>
        <div className={styles.grid}>
          <Card title="Řádky">
            <RowList>
              <li>
                <Row
                  lead={<SpotIcon name="cart" />}
                  title="Potraviny"
                  meta="Běžný účet · 26. 11. 2026"
                  trail={<Money minor={-45_650} currency="CZK" tone="signed" />}
                />
              </li>
              <li>
                <Row
                  lead={<SpotIcon name="cash" />}
                  title="Mzda a odměny"
                  meta="Příjem"
                  trail={
                    <Money
                      minor={4_250_000}
                      currency="CZK"
                      tone="signed"
                      signed
                    />
                  }
                />
              </li>
              <li>
                <Row
                  lead={<DateLeaf day="2026-12-30" />}
                  title="Nájem"
                  meta="Lístek s datem"
                  trail={<Money minor={-1_500_000} currency="CZK" />}
                />
              </li>
              <li>
                <Row
                  lead={<DateLeaf day="2026-12-04" attention />}
                  title="Elektřina"
                  meta="Čeká na potvrzení"
                  trail={<Money minor={-185_000} currency="CZK" />}
                />
              </li>
              <li>
                <Row
                  title="Účet v EUR"
                  meta="Odkaz na podrobnosti"
                  href="#"
                  trail={<Money minor={140_000} currency="EUR" />}
                  trailSub={
                    <>
                      ≈ <Money minor={3_420_900} currency="CZK" estimated />
                    </>
                  }
                />
              </li>
            </RowList>
          </Card>
          <Card title="Výběr a panel">
            <div className={styles.stack}>
              <Select
                label="Měna"
                defaultValue="EUR"
                options={[
                  { value: 'CZK', label: 'CZK' },
                  { value: 'EUR', label: 'EUR' },
                  { value: 'USD', label: 'USD' },
                ]}
              />
              <Select
                label="S chybou"
                error="Vyberte měnu."
                options={[{ value: '', label: '—' }]}
              />
              <Button variant="ghost" onClick={() => setSheet(true)}>
                Otevřít panel
              </Button>
            </div>
          </Card>
        </div>
        <Sheet
          open={sheet}
          onClose={() => setSheet(false)}
          title="Ukázkový panel"
        >
          <div className={styles.stack}>
            <TextField
              label="Název"
              data-autofocus
              placeholder="Fokus začíná tady"
            />
            <Button block onClick={() => setSheet(false)}>
              Hotovo
            </Button>
          </div>
        </Sheet>
        <Card>
          <FoldRow row={<Row title="Jídlo" trail="7 200 Kč" />}>
            <RowList>
              <li>
                <Row title="Restaurace" trail="2 900 Kč" />
              </li>
            </RowList>
          </FoldRow>
          <Disclosure title="Archivované" count={2}>
            <RowList>
              <li>
                <Row title="Stará karta" meta="Běžný účet" />
              </li>
              <li>
                <Row title="Kino" meta="Výdaje" />
              </li>
            </RowList>
          </Disclosure>
        </Card>
        <Card title="Načítání">
          <Skeleton>
            <SkeletonRows count={2} lead meta={1} trail />
          </Skeleton>
        </Card>
        <Card title="Načítání: tvary a jejich rohy">
          <Skeleton announce={false} className={styles.grid}>
            {(
              [
                'card',
                'tile',
                'field',
                'chart',
                'button',
                'round',
                'leaf',
              ] as const
            ).map((shape) => (
              <div key={shape}>
                {shape}
                <SkeletonBox
                  shape={shape}
                  height={64}
                  width={shape === 'round' ? 64 : undefined}
                />
              </div>
            ))}
          </Skeleton>
        </Card>
      </section>

      <section className={styles.section}>
        <h2>Grafy</h2>
        <div className={styles.grid}>
          <Card title="Sloupce s průměrem">
            <ColumnChart
              label="Ukázkové sloupce"
              name="Výdaje"
              labels={['srp', 'zář', 'říj', 'lis']}
              tipLabels={[
                'Srpen 2026',
                'Září 2026',
                'Říjen 2026',
                'Listopad 2026',
              ]}
              currency="CZK"
              values={[1_850_000, 2_100_000, 1_700_000, 1_200_000]}
              reference={{ value: 1_883_333, label: 'Průměr 3 měsíců' }}
            />
          </Card>
          <Card title="Dvojice pruhů">
            <PairedBars
              currency="CZK"
              names={['Listopad', 'Průměr']}
              rows={[
                { id: 'a', label: 'Potraviny', a: 650_000, b: 720_000 },
                { id: 'b', label: 'Doprava', a: 120_000, b: 95_000 },
                { id: 'c', label: 'Zábava', a: 0, b: 210_000 },
              ]}
            />
          </Card>
        </div>
      </section>

      <section className={styles.section}>
        <h2>Rozpočet den po dni</h2>
        {downhills.map(({ title, left, tone, amount }) => (
          <Card key={title} hero title={title}>
            <Downhill
              leftByDay={left}
              days={30}
              tone={tone}
              amount={
                amount ?? formatMoney(Math.abs(left.at(-1)!) * 69_950, 'CZK')
              }
              word={tone === 'over' ? 'přes' : 'zbývá'}
              labels={{ first: '8. 11.', today: 'Dnes', last: '7. 12.' }}
            />
          </Card>
        ))}
      </section>

      <section className={styles.section}>
        <h2>Odhad proti ceně</h2>
        {forecastCharts.map(({ title, finished = false, ...chart }) => (
          <Card key={title} hero title={title}>
            <ForecastChart
              label={title}
              from="2026-02-01"
              days={365}
              cost={365_000}
              costName="Roční kupón"
              finished={finished}
              currency="CZK"
              {...chart}
            />
          </Card>
        ))}
      </section>

      <section className={styles.section}>
        <h2>Útrata po rozpočtech</h2>
        {spendings.map(({ title, blocks, over }) => (
          <Card key={title} hero title={title}>
            <SpendingBlocks
              spent={blocks.reduce((sum, b) => sum + b.minor, 0)}
              budget={over ? 5_000_000 : 6_995_000}
              over={over ? over * 100 : null}
              blocks={blocks}
              currency="CZK"
            />
          </Card>
        ))}
      </section>

      <section className={styles.section}>
        <h2>Zůstatek den po dni</h2>
        <div className={styles.grid}>
          {balances.map(({ title, crowns }) => (
            <div key={title} className={styles.balance}>
              <h3>{title}</h3>
              <BalanceLine
                days={crowns.map((c, i) => ({
                  day: addDays('2026-12-25', i + 1 - crowns.length),
                  minor: c * 100,
                  change: i === 0 ? null : (c - crowns[i - 1]) * 100,
                }))}
                count={TREND_DAYS}
                currency="CZK"
              />
            </div>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h2>Plochy a zprávy</h2>
        <div className={styles.grid}>
          <Card hero>
            <div className={styles.stack}>
              <span className={styles.heroLabel}>Čisté jmění</span>
              <span className={styles.heroNum}>
                <Figure
                  text={formatMoney(124_356_050, 'CZK', { decimals: 'never' })}
                />
              </span>
            </div>
          </Card>
          <Card
            title="Karta, která někam vede"
            href="#"
            count={10}
            icon={<ListIcon />}
            action={
              <Button variant="pill">
                <PlusIcon />
                Přidat
              </Button>
            }
          >
            <p>Nadpis je odkaz, vpravo jsou jen akce.</p>
          </Card>
          <Card
            hero
            title="Akce na panelu"
            action={
              <Button variant="pill">
                <PlusIcon />
                Přidat
              </Button>
            }
          >
            <p>Na panelu má tlačítko světlejší podklad.</p>
          </Card>
          {(['ochre', 'sage', 'slate', 'plum', 'terra'] as const).map(
            (tint) => (
              <Card key={tint} tint={tint} title={`Tónovaná karta: ${tint}`}>
                <p>Například skupina účtů.</p>
              </Card>
            ),
          )}
          <Card title="Čára s plochou">
            <LineChart
              label="Ukázková čára s plochou"
              labels={['srp', 'zář', 'říj', 'lis']}
              tipLabels={[
                'Srpen 2026',
                'Září 2026',
                'Říjen 2026',
                'Listopad 2026',
              ]}
              currency="CZK"
              series={[
                {
                  name: 'Zůstatek',
                  color: 'var(--ink)',
                  values: [27_000_000, 29_000_000, 28_500_000, 30_600_000],
                  area: 'var(--s3)',
                },
              ]}
            />
          </Card>
          <Card>
            <EmptyState icon={<PlanIcon />} title="Prázdný stav">
              Krátké vysvětlení, co tu bude a jak to přidat.
            </EmptyState>
          </Card>
          <Card title="Soubor">
            <FileField label="Soubor JSON" name="file" />
          </Card>
          <Card title="Hledání">
            <SearchDemo />
            <OrderDemo />
          </Card>
        </div>
        <Banner action={<Button variant="ghost">Zadat</Button>}>
          <b>Hodnoty investic za listopad</b> chybí u dvou účtů.
        </Banner>
        <Banner tone="attention">
          Kurz ČNB pro dnešek zatím není, použit poslední známý.
        </Banner>
        <Banner tone="problem">Uložení se nepovedlo. Zkuste to znovu.</Banner>
        <Banner tone="done">Data jsou nahraná.</Banner>
        <Note>Zatím tu nic není.</Note>
        <Note tone="problem">Soubor se nepodařilo přečíst.</Note>
      </section>
    </main>
  )
}

function OrderDemo() {
  const [names, setNames] = useState(['Current', 'Savings', 'Cash', 'Fund'])
  return (
    <OrderList
      label="Order"
      items={names.map((name) => ({ id: name, name }))}
      onChange={setNames}
      cut={{ after: 3, label: 'Not shown' }}
    />
  )
}

function SearchDemo() {
  const [query, setQuery] = useState('')
  return (
    <SearchField
      label="Hledat"
      placeholder="Název, kategorie nebo poznámka"
      value={query}
      onValueChange={setQuery}
    />
  )
}
