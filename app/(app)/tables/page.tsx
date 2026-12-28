import Link from "next/link";
import { Shirt } from "@/components/Shirt";
import { TableRows } from "@/components/TableRows";
import { getPlayer } from "@/lib/players";
import { leagueNames, moves, myLeague } from "@/lib/rewards";
import { clubWars, fewestPlayers, playersTable, schoolWars, squadTable } from "@/lib/tables";
export const metadata = { title: "Tables" };
const tabs = [["players", "Players"], ["clubs", "Clubs"], ["campus", "Campus"], ["league", "League"], ["squads", "Squads"]] as const;
const empty = <p>No games this week yet. The first one to play goes top.</p>;
export default async function Tables({ searchParams }: { searchParams: Promise<{ t?: string; by?: string }> }) {
  const q = await searchParams, t = tabs.find(([id]) => id === q.t)?.[0] ?? "players", by = q.by === "all" || q.by === "rating" ? q.by : "week", me = await getPlayer();
  return <main><section className="wrap pagehead"><h1>{{ players: "Who knows ball?", clubs: "Club Wars", campus: "Campus Wars", league: "Your league", squads: "Squads" }[t]}</h1>
    <nav className="pills" aria-label="Tables">{tabs.map(([id, name]) => <Link key={id} href={`/tables?t=${id}`} aria-current={t === id ? "page" : undefined}>{name}</Link>)}</nav></section>
    <div className="white sheetup"><div className="narrow text page">{t === "players" ? <Players by={by} me={me} /> : t === "clubs" ? <Clubs me={me} /> : t === "campus" ? <Campus me={me} /> : t === "league" ? <League me={me} /> : <Squads me={me} />}</div></div></main>;
}
type Me = Awaited<ReturnType<typeof getPlayer>>;
async function Players({ by, me }: { by: "week" | "all" | "rating"; me: Me }) {
  const rows = await playersTable(by, me);
  return <><nav className="textnav">{([["week", "This week"], ["all", "All time"], ["rating", "Rating"]] as const).map(([id, name]) => <Link key={id} href={`/tables?by=${id}`} aria-current={by === id ? "page" : undefined}>{name}</Link>)}</nav>
    {rows.length ? <TableRows rows={rows} unit={by === "rating" ? "rating" : "XP"} /> : by === "rating" ? <p>Ratings appear after ten quick play or Showdown games. Nobody has got there yet.</p> : empty}
    {me?.guest && <p className="nudge">Guests don&apos;t show on the tables. <Link href="/waitlist"><b>Claim your name</b></Link> to take your place.</p>}
    {me && !me.guest && me.under_18 === null && <p className="nudge">You show as a hidden player until you <Link href="/welcome"><b>tell us your age</b></Link>.</p>}</>;
}
async function Clubs({ me }: { me: Me }) {
  const rows = await clubWars(me), top = Math.max(1, ...rows.map((r) => r.value ?? 0));
  return <><p className="muted">Average points per question this week. A bigger fanbase gets no head start.</p><ol className="wars">{rows.map((r, i) => <li key={r.club.id} className={r.me ? "me" : ""}><Link href={`/tables/club/${r.club.id}`}><span className="display">{r.value === null ? "" : i + 1}</span><Shirt club={r.club} width={6} outline="#4A4A4A" /><b>{r.club.name}</b><span className="bar"><i style={{ transform: `scaleX(${(r.value ?? 0) / top})` }} /></span><span className="num">{r.value ?? `${r.players} of ${fewestPlayers}`}</span></Link></li>)}</ol><p className="muted small">A club needs {fewestPlayers} players in the week to be ranked. New week every Monday.</p></>;
}
async function Campus({ me }: { me: Me }) {
  const rows = await schoolWars(me);
  return <><p className="muted">Average points per question this week, school against school.</p>{rows.length ? <ol className="wars plain-rows">{rows.map((r, i) => <li key={r.id} className={r.me ? "me" : ""}><Link href={`/tables/school/${r.id}`}><span className="display">{r.value === null ? "" : i + 1}</span><b>{r.name}</b><span className="num">{r.value ?? `${r.players} of ${fewestPlayers}`}</span></Link></li>)}</ol> : <p>No school has played this week. Get yours on first.</p>}{me && !me.school_id && <p className="nudge"><Link href="/welcome"><b>Add your school</b></Link> so your points count for it.</p>}</>;
}
async function League({ me }: { me: Me }) {
  const l = me && await myLeague(me);
  if (!l) return <p>{me?.guest || !me ? <>Leagues are for named players. <Link href="/waitlist"><b>Claim your name</b></Link> to enter one.</> : <>Play one game this week and you&apos;re in a league of 30. <Link href="/daily"><b>Play today&apos;s five</b></Link></>}</p>;
  const n = l.rows.length, up = Math.min(moves, Math.ceil(n / 3)), down = n > 2 * moves && l.division > 0 ? n - moves : Infinity;
  return <><h2>{leagueNames[l.division]}</h2><p className="muted">{l.division < leagueNames.length - 1 ? `The top ${up} go up on Monday.` : "This is the top division. Stay in it."}{down < Infinity ? ` The bottom ${moves} go down.` : ""}</p><TableRows rows={l.rows.map((r) => ({ place: r.place, name: r.name, club: r.club, value: r.xp, me: r.me, link: true }))} unit="XP" up={l.division < leagueNames.length - 1 ? up : 0} down={down} /></>;
}
async function Squads({ me }: { me: Me }) {
  const rows = await squadTable(me);
  return <><p className="muted">Average XP per member this week. A squad needs three members.</p>{rows.length ? <ol className="wars plain-rows">{rows.map((r, i) => <li key={r.name} className={r.me ? "me" : ""}><span><span className="display">{i + 1}</span><b>{r.name}</b><span className="num">{r.value}</span></span></li>)}</ol> : <p>No squad has played this week.</p>}<Link className="btn line" href="/squad" style={{ marginTop: 18 }}>{me?.squad_id ? "My squad" : "Start a squad"}</Link></>;
}
