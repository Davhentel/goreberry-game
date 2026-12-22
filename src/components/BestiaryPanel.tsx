import { useRef, useState } from 'react'
import { asset } from '../catalog'
import { matchesSearch } from '../data/search'
import { behaviors, enemies, enemyAsset } from '../data/enemies'
import {
  claimJournalMilestone,
  economy,
  fitsCredit,
  journalRewards,
  milestones,
  speciesBonus,
  useGame,
} from '../store/gameStore'
import { Currency } from './phase5Ui'
import { economyAudio } from '../engine/EconomyAudio'
import { economyNotice } from '../store/economyResult'
import { enemyVariant, miniCrestFrame } from '../graphics/enemyVariants'

// A bejegyzések sorrendje a mentésben rögzített fajazonosítókat követi.
const notes = [
  'Kívül gumicukor, belül üres. A boncolásnál a cukormáz volt a legnehezebb rész.',
  'A cukorszálak minden ugrásnál megfeszülnek. A fülében talált rugó nem gyári alkatrész.',
  'Gurulás közben vékony húscsíkot hagy a padlón. Álló példányt még nem sikerült vizsgálni.',
  'A darabjait szín szerint leltároztuk. Egy piros kocka azóta is az ujjunkba harap.',
  'Előbb szakad el a varrat, mint hogy feladná. A vatta alól fogak hullanak.',
  'A jeges szárnyakat csúszásgátló helyett szikékkel szerelte fel. Ez mindent megmagyaráz.',
  'Nyolc kar, kilenc gombszem. A fölösleges szem pislogott a boncasztalon.',
  'A föld alatt spórával jelöli ki az utat. A sapkája eltávolítás után is növekedett.',
  'A szirmai töltényként válnak le. A váza inkább ketrec legyen.',
  'A fogtündér háromszor visszautasította. Azóta ő szedi a fogpénzt.',
  'Fogszabályzóból sző hálót. A fennakadtaknak ritkán marad egyenes a mosolya.',
  'A foga erősebb, mint a csontjai. Ezt többnyire átlagos csivaváknál is megfigyeltük.',
  'A fellépése előtt csengőt ráz. A harmadik csengésre elfogy a közönség.',
  'A fűrészt nem lehetett lecsatolni. A sértetlen részek elég szépen hűltek.',
  'A tócsában a lábnyoma is pezseg. A mintát nem ajánlott szagolgatni.',
  'A tölteléke a saját fajtájából készül. A receptet a nekrológ rovatban közli.',
  'A porcelánarc alatt rugós csápok bújnak meg. Az altatódalra csak gyorsabban mászik.',
  'A felvételi papírján a metszés helye már előre be volt jelölve.',
  'A sötét árkokban nesztelen. A harapásnyom az első biztos nyom.',
  'A csésze eltört; a lakója ettől egyáltalán nem lett szabadabban leöblíthető.',
  'A prédikáció vége előtt beránt az oltárhoz. A feloldozáshoz fogó kell.',
  'Repedt ostyapáncélja alatt ragacsos bélés rejtőzik. A szerszám tőle végleg cukros lett.',
  'A sárgarépa helyén célzóüreg nyílik. Nyáron a boncterem mélyhűtőjét követeli.',
  'Hóba írja a parancsait. Az első tiltott utasítás a hógolyó elkapása.',
  'A roncsból csak őt lehetett kiemelni. Csavarjait saját maga tekeri vissza.',
  'A pofazacskókban apró fogakat tárol. Egyik sem az övé volt.',
  'A lepotyogó töviseket ökölre kötötte. Az öntözési utasításban a vér szó szerepel.',
  'A fecskendőin a lejárati dátum alá valaki halálozási dátumot írt.',
  'A röntgenképen nem a csontok látszanak, hanem az utolsó áldozat lenyomata.',
  'A patái kiégetik a padlót. Lehűlés után az ujjlenyomatok a hamuban maradnak.',
  'A glória felfogja a forró hüvelyeket. Tisztítás előtt ki kell várni a sortűz végét.',
  'Minden szeme külön céloz. Az altatáshoz az összeset egyszerre kell becsukni.',
  'A műszakot cukorral kezdi és bárddal fejezi be. A pult alatt a vevők maradéka sorakozik.',
  'Az óvodai alvásidőben is számolja a lépéseket. A hiányzókért személyesen megy.',
  'Különböző játékokból varrták egybe. Mindegyik darab más hangon kér új testet.',
  'A koronája élő micélium. Egyetlen köhintéséből új trónörökösök nőnek.',
  'A párna alól nem csak a tejfogakat viszi el. A váltópénzét a saját állkapcsában őrzi.',
  'A kriptában a címere alatt csontport szitál. A lakoma végén mindenki hazamegy, darabokban.',
  'A nevetés szünetében csak a kötélszerkezet ropogása hallható.',
  'Az istállót adatközponttá alakította. Az udvarban már semmi nem kér második fejést.',
  'A koronát az első saválló tojásból faragták. A tó többi lakója visszakérné.',
  'A kemence ablakában kekszek gyülekeznek. A formájuk ijesztően ismerős.',
  'Az üvegszemek forgása néha megakad. Akkor a néző mozog helyettük.',
  'A csatorna minden rácsán ezt a címert találtuk. A túlélők nem tudták lerajzolni.',
  'Az ostyából ítéletet oszt. A büntetés többnyire ragadós és édes.',
  'A puttony belülről fagyott össze. A listán nem nevek, hanem olvadáspontok állnak.',
  'Minden körrel egy fokkal lejjebb engedi a pengéit. A jegypénztár zárva marad.',
  'A homokban csak a körkörös fogsor nyoma marad. A többit nyomban visszanyeli.',
  'Az üveg a sok elektromos rántástól recseg. Az agy a műtéti jegyzőkönyvet magáról írta.',
  'A gyapjából egy minta is elég volna begyújtani a katlant.',
  'Az ítélet kihirdetése előtt megélezi a glóriáját. A tanúk hangja egyszerre hallgat el.',
  'A cukormáz alatt háromszor dobban valami. A harmadik dobbanás után már a kemence is menekülne.',
  'A mancsai mindent megtartanak. A boncoló kesztyűje sem jött vissza egyben.',
  'A morzsákból megint összeáll, de előbb visszapattan a polcról a koponyád felé.',
  'A hártyája megpattan, ha meglököd. A jegyzőkönyvbe ezért külön fröccsenésvédelmet kértünk.',
  'Föld alatt rakja össze a testét. Az utolsó kockája alatt találtunk egy elveszett csizmát.',
  'A gombjai nem díszek. A mellény tárolójára utólag került rá a figyelmeztetés.',
  'Mindent jégre tesz, mielőtt operál. A betegek többnyire a szikéitől fagynak le.',
  'Behúzott csápokkal ártatlanul hever. A kioldás után alig marad mit lefényképezni.',
  'A tusba gombafonalakat növesztett. Az üres fegyvert egy hét után is tilos kinyitni.',
  'A könnyeidből tájékozódik. Rétegenként visszanő, míg te még az elsőnél sírsz.',
  'A rossz fogak szagát falon át megérzi. A jókat is képes rosszá tenni.',
  'Szájában drótból font fogsor kattog. A petéit az óvatlanok csizmájába rakja.',
  'Úgy ás, hogy rendszerint a sírásó találja meg utoljára a saját sírját.',
  'A konfetti papírnak látszik, amíg rá nem tapad az első köpenyre.',
  'A sonkája már rajt előtt füstöl. Futni ugyan nem tud megállni, de felfogni sem könnyű.',
  'Ha a tollazata felborzolódik, a mocsár iszappal együtt hátrál.',
  'Fahéjszaga a csapda egyetlen barátságos része. A kioldó a legédesebb morzsa alatt lapul.',
  'A rugó mindig visszahúzza a polcra. A porcelánrepedéseket valami belülről feszíti.',
  'A műtétet meg nem jelent betegen is elvégzi. A kórterem végéből behúzza az ágyat.',
  'A csatorna visszhangja elárulja, hogy céloz. A lövés után a csöpögés ritmusa megváltozik.',
  'A dugulás megszüntetése után ő maradt a csőben. Azóta nyomás alól köp.',
  'Csokoládéval szenteli meg a földet. Amikor elfogy, a hívek belesüllyednek.',
  'A pajzsát a melegtől sem engedi el. Aki megfogja, annak a keze is rajta marad.',
  'Már a legkisebb ráütéstől csörög. A fagyasztó falára került szilánkokat nem számoltuk meg.',
  'A hógolyót kézzel állítja össze. A közepe mindig nehezebb, mint amennyit a hó indokolna.',
  'A visszapillantó tükrén minden bekötött áldozatot bejelöl. Az ablakmosó piros.',
  'A járata szűk, a foga nem. A felszínen csak apró állkapocsdarabok maradnak.',
  'A saját tüskéit tölti vissza. Vihar után fém helyett a padlót kell átnézni.',
  'A láncon függő tű csak csali. Az igazi injekció a lidérc árnyékából érkezik.',
  'Amikor eltűnik, a padlón még zsibbadást hagy. A bordáit két külön helyen találtuk.',
  'Az első füstfelhő jelöli a célpontot. A második után már csak hamu marad.',
  'Ugrás közben lő, földet érve számol. A tollait nyílvesszővé hegyezi.',
  'A rábízott pokolfajzatokat jó pásztor módjára őrzi. Néha a kívülállót is betereli.',
  'A cukorréteget egyetlen lendülettel húzza le. Nem kér engedélyt attól, aki alatta van.',
  'A tökéletes építményt megszállottan keresi. A szétesett játékosokat az éltörés szerint válogatja.',
  'A varrataira sosem ad garanciát. A következő kuncsaftot mindig az előző darabjaiból foltozza.',
  'A Spóraköpő módosította a receptet, miután a mintaház egész személyzete gyökeret eresztett.',
  'A zománcot őrli, a tömést kiköpi. A laborban csak fémnyomokat találtunk.',
  'A köztemetőben még a régi névtáblákat is betakarja. Friss sírnál a lapátja magától mozdul.',
  'A porondon a függöny mögül sem lehet kijutni. Pötyi oda is dobott egy lufit.',
  'A disznóólban a fokozatokat nem rang, hanem szeletvastagság szerint osztja ki.',
  'A békalencse levelei alatt csapdát tart. Felszínre csak akkor jön, ha beszorultál alá.',
  'A sütő mellett nőtt meg ekkorára. A belseje nyers, a környezete már nem.',
  'A babaházban minden szék foglalt. A bárónő egyiket sem engedi felállni.',
  'A rács közé szorult egyenruhát nem sikerült leválasztani róla. Szolgálat közben is csöpög.',
  'A mártíromságát saját maga osztja be, de a körülötte állók halnak meg előbb.',
  'A hódara tetején korona úszik. Balzsamozás előtt hűteni kell, különben megindul.',
  'A vurstli bejáratánál régi zsetonokat szed. A büféből eltűnt az összes kés.',
  'A dűne túloldalán már hallani a rágását. A homokot fogközt szitálja át.',
  'A sziréna nem riasztás: Sára így jelenti be a következő műtéti kört.',
  'A szultán a kihűlt salakból állít trónt. A foglyok levált lábnyomát is beönti.',
  'A hárfa utolsó húrjának feszességét minden vendég után ellenőrzi.',
  'A pokol cukrászában nincs mérleg. A hozzávalót egy ütésre méri és kettőre formázza.',
] as const

const categories = { normal: 'Ellenségek', mini: 'Kisfőellenfelek', boss: 'Főellenfelek' }

export function BestiaryPanel() {
  const save = useGame()
  const [filter, setFilter] = useState<keyof typeof categories | 'all'>('all')
  const [name, setName] = useState('')
  const [notice, setNotice] = useState('')
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)
  const claim = async (id: number, milestone: number, title: string) => {
    if (pendingRef.current) return
    pendingRef.current = true
    setPending(true)
    setNotice('')
    try {
      const result = await economy((s) => claimJournalMilestone(s, id, milestone), save.profile)
      economyAudio(result, 'loot')
      setNotice(
        result.saved && result.applied
          ? title + ': mérföldkő jutalma átvéve.'
          : result.saved && result.reason === 'wallet_cap'
            ? 'A Vérgyémánt-jutalom nem fér be az 1 milliárdos plafon alá. A mérföldkő és a fajbónusz később is igényelhető.'
            : economyNotice(result),
      )
    } finally {
      pendingRef.current = false
      setPending(false)
    }
  }
  const visibleEnemies = enemies
    .map((enemy, id) => ({ ...enemy, id }))
    .filter(({ id, rank, name: title }) =>
      (filter === 'all' || filter === rank) &&
      matchesSearch(save.journal[id] > 0 ? title : 'Ismeretlen lény', name),
    )
  return (
    <div className="phase5-panel">
      <div className="gear-toolbar gear-bestiary-tools">
        <h3>Bonc-napló</h3>
        <span>
          {save.journal.filter(Boolean).length}/{enemies.length} felfedezve
        </span>
        <label>
          Típus{' '}
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="all">Összes</option>
            {Object.entries(categories).map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Keresés <input type="search" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      </div>
      <p className="gear-notice" role="status">
        {notice}
      </p>
      {visibleEnemies.length === 0 && <p role="status">Nincs találat</p>}
      <div className="gear-grid">
        {visibleEnemies.map(({ name: title, ai, rank, id }) => {
          const kills = save.journal[id],
            visible = kills > 0,
            label = visible ? title : 'Ismeretlen lény',
            mask = save.journalClaims[id],
            bonus = speciesBonus(save, id),
            portrait = enemyAsset(id),
            bossSilhouette = rank === 'boss' && !visible,
            variant = visible ? enemyVariant(id) : undefined
          return (
            <article className="gear-tile gear-bestiary" key={id}>
              <div className="gear-portrait-frame">
                <img
                  className={
                    'gear-portrait' +
                    (bossSilhouette ? ' gear-boss-silhouette' : visible ? '' : ' gear-silhouette')
                  }
                  loading="lazy"
                  alt=""
                  style={variant ? { filter: variant.filter } : undefined}
                  src={asset(bossSilhouette ? portrait.replace(/\.png$/, '_silhouette.png') : portrait)}
                />
                {variant?.badge && (
                  <span
                    className={'gear-variant-badge' + (variant.crest ? ' gear-mini-crest' : '')}
                    title={variant.crest ? 'Kisfőellenfél jelvénye' : 'Színváltozat'}
                    aria-label={variant.crest ? 'Kisfőellenfél jelvénye' : 'Színváltozat'}
                    role="img"
                  >
                    {variant.crest ? (
                      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" data-mini-crest={id}>
                        <path d={miniCrestFrame} fill="#251329" stroke={variant.badge} strokeWidth="2" strokeLinejoin="round" />
                        <path d={variant.crest} fill="none" stroke={variant.badge} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round" />
                      </svg>
                    ) : (
                      <svg aria-hidden="true" width="14" height="14" viewBox="-7 -7 14 14">
                        <path d="M0-5 5 0 0 5-5 0Z" fill={variant.badge} stroke="#211229" strokeWidth="1.6" />
                      </svg>
                    )}
                  </span>
                )}
              </div>
              <h3>{label}</h3>
              <small>
                {rank === 'normal'
                  ? visible
                    ? behaviors[ai]
                    : 'Ellenség'
                  : rank === 'mini'
                    ? 'Kisfőellenfél'
                    : 'Főellenfél'}
              </small>
              <p>{visible ? notes[id] : 'Az első győzelem után kerül be a leírás.'}</p>
              <strong>Legyőzve: {kills.toLocaleString('hu-HU')} alkalommal</strong>
              <small>
                {bonus > 0
                  ? '+' + Math.round(bonus * 100) + '% sebzés e faj ellen'
                  : 'Nincs aktív fajbónusz'}
              </small>
              <div className="gear-milestones" aria-label="Mérföldkövek">
                {milestones(id).map((count, i) => {
                  const done = (mask & (1 << i)) !== 0
                  const capBlocked =
                    !done && kills >= count && !fitsCredit(save, { gems: journalRewards[i] })
                  return (
                    <button
                      key={i}
                      className={done ? 'selected' : ''}
                      disabled={pending || done || kills < count}
                      onClick={() => void claim(id, i, title)}
                    >
                      <strong>{count} ölés</strong>
                      {done ? (
                        <small>Átvéve</small>
                      ) : (
                        <Currency type="gems" amount={journalRewards[i]} />
                      )}
                      {i > 0 && <small>+{i === 1 ? 2 : 5}% fajsebzés</small>}
                      {capBlocked && <small>Tárca megtelt — később igényelhető.</small>}
                    </button>
                  )
                })}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
