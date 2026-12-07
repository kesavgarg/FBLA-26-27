"""Builds the slide deck's files (project/deck.json, deck.css, slides/*.html).
Run: python3 -I presentation/deck-source/build_deck.py
Then publish project/ to the Slides artifact. Images are /_blob ids already
uploaded to the artifact (screenshots from presentation/tools/deck-shots.mjs)."""
import html, json, pathlib, re, datetime

ROOT = pathlib.Path(__file__).resolve().parent / "project"
SLIDES = ROOT / "slides"

IMG = {
    "landing": "/_blob/f5759e539b888e6a0ab4b8878be4b899",
    "login": "/_blob/2a2b2f7b65246fe58d2c6e11e7ae7bbd",
    "dashboard": "/_blob/5100ee299c878cc3b7efbb2f820adc62",
    "profile": "/_blob/efc55e3189a6da580975a10e8d10257f",
    "shop": "/_blob/ae16e8453ecb91d45601526d5405c0d8",
    "product": "/_blob/8545b94ceb4dff6398416341dff80eaa",
    "cart": "/_blob/06322d39878bb6a137b8ad198df3e644",
    "checkout": "/_blob/0b8207f1b36b8bbd563b4f1f1fcafe00",
    "relax": "/_blob/b77658d2218524d2aa5a96937846b1e7",
    "a11y": "/_blob/c259750778b14626716c844ed6ad8ba1",
    "phone": "/_blob/b5f6f0a904d4166e1249793bf1a1356c",
    "goody": "/_blob/e55e42e1a86e6214a869fdb8e1d08a37",
    "refills": "/_blob/9751e3cb4f0bd77b8005b5421dfe5e23",
    "doctor": "/_blob/05d3927ca990a437fe584e93c3375adc",
    "team": "/_blob/973ca1d46604636ff6d022ca81cef758",
    "admin": "/_blob/e3405672c49e8c09cce6a6da3547d908",
    "doc-readme": "/_blob/f468c1f5110937515ada9b8677a8001a",
    "doc-source": "/_blob/5e92129314a5362bc1576cd3985da1ed",
    "doc-libraries": "/_blob/92e9703a129efa3bbbce49979901cb6f",
    "doc-attribution": "/_blob/1ca4679484b50b5c6f1fac57ede40ce2",
}

e = html.escape
KW = r"\b(export|function|async|await|const|let|if|else|return|for|of|new|create|policy|on|for|select|to|using|returns|language|security|definer|declare|begin|end|raise|exception|insert|into|values|not|between)\b"


def code_html(src: str) -> str:
    lines = []
    for raw in src.strip("\n").split("\n"):
        stripped = raw.strip()
        esc = e(raw).replace(" ", "&#160;")
        if stripped.startswith(("//", "/*", "*", "--")):
            lines.append(f'<span class="cmt">{esc}</span>')
        else:
            lines.append(re.sub(KW, r'<span class="kw">\1</span>', esc))
    return "<p>" + "<br>".join(lines) + "</p>"


def notes(text: str) -> str:
    return f"<aside>{e(' '.join(text.split()))}</aside>"


def points(items):
    out = []
    for i, (h, b) in enumerate(items, 1):
        out.append(f'<div class="point"><p class="badge">{i}</p><div class="txt"><h3>{e(h)}</h3><p class="body">{e(b)}</p></div></div>')
    return "\n".join(out)


def feature(id, eyebrow, title, items, img, alt, live, note, cls="", img2=None, alt2=""):
    pic = f'<img class="shot" src="{IMG[img]}" alt="{e(alt)}" style="width:900px; height:563px">'
    if img2:
        pic = (
            f'<div class="stack"><img class="shot" src="{IMG[img]}" alt="{e(alt)}" style="width:820px; height:513px">'
            f'<img class="shot back" src="{IMG[img2]}" alt="{e(alt2)}" style="width:620px; height:388px"></div>'
        )
    return f"""<section id="{id}" class="{cls}" data-transition="fade">
<div class="split">
<div class="col">
<div class="head"><p class="eyebrow">{e(eyebrow)}</p><h2 class="title">{e(title)}</h2></div>
{points(items)}
</div>
{pic}
</div>
<p class="foot"><span class="live">LIVE</span> {e(live)}</p>
<p class="num"></p>
{notes(note)}
</section>"""


def code(id, eyebrow, title, explain, src, path, note):
    rows = "\n".join(f'<div class="layer"><p class="name">{e(n)}</p><p class="what">{e(w)}</p></div>' for n, w in explain)
    return f"""<section id="{id}" class="tint">
<div class="split" style="align-items:flex-start">
<div class="col" style="gap:0">
<div class="head" style="margin-bottom:24px"><p class="eyebrow">{e(eyebrow)}</p><h2 class="title">{e(title)}</h2></div>
{rows}
</div>
<div class="code">{code_html(src)}</div>
</div>
<p class="foot">From {e(path)}</p>
<p class="num"></p>
{notes(note)}
</section>"""


def doc(id, n, title, file, img, includes, note):
    rows = "\n".join(f'<div class="layer"><p class="name">{e(a)}</p><p class="what">{e(b)}</p></div>' for a, b in includes)
    return f"""<section id="{id}">
<div class="split" style="align-items:flex-start">
<img class="shot page" src="{IMG[img]}" alt="First page of the {e(title)} document" style="width:600px; height:776px">
<div class="col" style="gap:0">
<div class="head" style="margin-bottom:24px"><p class="eyebrow">If we have time · Document {n} of 4</p><h2 class="title">{e(title)}</h2><p class="small">{e(file)}</p></div>
{rows}
</div>
</div>
<p class="num"></p>
{notes(note)}
</section>"""


S = {}

S["cover"] = f"""<section id="cover" class="dark" data-transition="fade">
<div class="split">
<div class="col">
<p class="eyebrow">FBLA Introduction to Programming · 2026–27</p>
<h1 class="cover-name">Goodson<br>Drug Co.</h1>
<p class="lead">A digital pharmacy ordering platform, built with input from Cumming’s hometown pharmacy.</p>
<p class="names">Kesav Garg · Saketh Kamalapuri</p>
</div>
<img class="shot" src="{IMG['landing']}" alt="The Goodson Drug Co. website home page" style="width:820px; height:513px">
</div>
<p class="foot">Topic: Local Business Digital Ordering System · Student project · fictional patients and prices</p>
{notes('''KESAV: Hi judges, I'm Kesav Garg. SAKETH: And I'm Saketh Kamalapuri. KESAV: We built a digital
ordering platform for Goodson Drug Co., the pharmacy on the square in downtown Cumming. (Timer starts. The site is
already open on the second screen.)''')}
</section>"""

S["partner"] = f"""<section id="partner" data-transition="fade">
<div class="head"><p class="eyebrow">Our partner</p><h2 class="title">Why we picked a real store, not a made-up brand</h2></div>
<div class="row">
<div class="card"><p class="who">A real business</p><h3>Goodson Drug Co.</h3><p class="body">Serving Cumming since 1959. Real customers give us real problems to solve, not invented ones.</p></div>
<div class="card"><p class="who">We called them</p><h3>Asked what they need</h3><p class="body">Refills, home medical equipment, old-time remedies, compounding and questions answered fast.</p></div>
<div class="card req"><p class="who">Tailored, then improved</p><h3>Built around them</h3><p class="body">Their real services, plus ideas of our own: a medicine dashboard, doctor chat and a calm space.</p></div>
</div>
<p class="statement-sm">Now we’ll show you the site.</p>
<p class="foot">Shaped with input from Goodson Drug Co. Not an official Goodson product; all patient data is fictional.</p>
<p class="num"></p>
{notes('''SAKETH: Why Goodson and not a random brand? A made-up company only has made-up problems. Goodson is a real
store that has served Cumming since 1959, so we could build for real needs. We called the store and asked what
customers come in for. [Say one specific thing the store told you on the call.] Then we tailored the site to what
they actually offer, and added ideas of our own. Let's show you.''')}
</section>"""

S["landing"] = feature("landing", "1 · Landing page", "A hometown front door", [
    ("Their story first", "Founded 1959, the motto, hours and the address on the square."),
    ("Their real services", "Compounding, pet medicines, shots, home medical gear."),
    ("Apple-style glass tabs", "A lens you can drag; a dock at the bottom on phones."),
    ("Signed in? Skip ahead", "You land on your own dashboard, not the home page."),
], "landing", "The landing page", "Scroll the home page, open Services, drag the glass lens between tabs.",
    "KESAV: The landing page tells Goodson's story first. Up top are glass tabs, like Apple's new design: the clear lens glides to the tab you pick, and you can even drag it. On a phone the same tabs become a dock at the bottom. LIVE: scroll the home page, click Services, drag the lens.")

S["landing-code"] = code("landing-code", "1 · Landing page · code", "Send each person to the right place", [
    ("Server first", "The page checks who is signed in before it draws anything."),
    ("One switch", "Each role has exactly one home page."),
    ("Safe default", "Anyone unknown is treated as a customer."),
], """// src/app/page.tsx: the home page
const user = await getSessionUser();
if (user) redirect(homePathForRole(user.role));

/** Each role's home page after signing in. */
export function homePathForRole(role: Role): string {
  switch (role) {
    case "staff":  return "/staff";
    case "doctor": return "/doctor";
    case "owner":  return "/owner";
    default:       return "/dashboard";
  }
}""", "src/app/page.tsx and src/lib/auth/roles.ts",
    "KESAV: The home page runs on the server. Before it draws anything, it asks who is signed in. If you are, it redirects you. The switch gives every role exactly one home: pharmacist, doctor, admin, and customers go to the dashboard. The default case means an unexpected role is treated as a customer, the role with the least access.")

S["login"] = feature("login", "2 · Sign-in, users and database", "Touch ID instead of a password", [
    ("Passkeys", "Face ID or Touch ID. The fingerprint never leaves the device."),
    ("Four kinds of user", "Customer, pharmacist, doctor and admin."),
    ("A real database", "Supabase Postgres holds products, orders and prescriptions."),
    ("Locked at the data", "Every table checks who is asking (row-level security)."),
], "login", "The sign-in page", "Sign in with the passkey, then show Profile → Passkeys.",
    "SAKETH: Signing in uses a passkey. You touch the fingerprint sensor, and only a public key is stored on our side, so there is no password to steal. There are four kinds of user. Everything lives in a Postgres database, and every table has rules that check who is asking. LIVE: sign in with the passkey.")

S["login-code"] = code("login-code", "2 · Sign-in · code", "Two locks: the page and the database", [
    ("Passkey sign-in", "The browser asks the fingerprint sensor; we get a session."),
    ("Full reload", "So the server sees the new sign-in cookie right away."),
    ("Row-level security", "Even a bug in our pages can’t show another person’s data."),
], """// Passkey sign-in (src/components/auth/passkey-sign-in.tsx)
const supabase = getSupabaseBrowserClient();
const { data, error } =
  await supabase.auth.signInWithPasskey();
if (error || !data?.session) throw error;
window.location.assign("/auth/continue");

-- The database itself checks every read (SQL)
create policy "profiles: read own" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));""", "passkey-sign-in.tsx and supabase/migrations/…_security.sql",
    "SAKETH: The top half is the passkey button. One call asks the browser for the fingerprint, and we get back a session. The bottom half is SQL: a policy that says you can only read your own profile row. So there are two locks, one in our pages and one in the database itself.")

S["dashboard"] = feature("dashboard", "3 · Dashboard", "Your day, the moment you sign in", [
    ("Next dose", "Times read from each prescription’s directions."),
    ("Mark it taken", "One tap; the week chart and the ring update."),
    ("Messages", "Pharmacy and doctor notes, Discord-style icons."),
    ("Shortcuts", "Refills, orders, symptom check and Relax."),
], "dashboard", "The patient dashboard", "Mark a dose taken and watch the ring and today’s bar change.",
    "KESAV: After you sign in, customers land here instead of the home page. It tells you when to take each medicine, and you can tap to mark a dose taken. The ring and the weekly bars show how you're doing. The inbox shows messages from the pharmacy and the doctor, each with its own icon, like Discord. LIVE: mark a dose taken.")

S["dashboard-code"] = code("dashboard-code", "3 · Dashboard · code", "Reading “twice daily” as clock times", [
    ("Plain words in", "Directions are written for people, not computers."),
    ("Patterns", "Every 8 hours, twice a day, at bedtime, once daily…"),
    ("No guessing", "If we can’t read it, we say “follow the label”."),
], """/** Turn written directions into dose times. */
export function doseTimesFor(directions: string) {
  const text = directions.toLowerCase();
  const every = text.match(/every\\s+(\\d{1,2})\\s+hours?/);
  if (every) {
    const gap = Number(every[1]);
    // Start at 7 AM, space doses through the day
    return Array.from({ length: 24 / gap },
      (_, i) => toClock(7 * 60 + i * gap * 60));
  }
  if (/twice (a |per )?day|twice daily/.test(text))
    return ["09:00", "21:00"];
  if (/bedtime|at night/.test(text)) return ["21:30"];
  if (/once (a |per )?day|daily/.test(text)) return ["09:00"];
  return []; // unreadable: show "follow the label"
}""", "src/lib/domain/doses.ts (shortened)",
    "KESAV: Prescriptions say things like 'take one tablet twice daily'. This function turns those words into clock times. It checks patterns from most specific to least: every N hours, twice a day, bedtime, once a day. If nothing matches it returns an empty list, and the dashboard says follow the label instead of guessing. It is a pure function, so we unit-test every pattern.")

S["shop"] = feature("shop", "4 · Ordering · the shop", "Goodson’s real shelves, online", [
    ("Glass category tabs", "Slide the lens to filter; the link updates too."),
    ("Their real departments", "Home Medical and Old-Time Remedies, from their site."),
    ("Studio photos", "Product photos instead of placeholder drawings."),
    ("Live stock", "Sold-out items say so before you add them."),
], "shop", "The shop filtered to Home Medical", "Search “cough”, then pick Home Medical from the glass tabs.",
    "SAKETH: The shop uses the same glass tabs for categories. Home Medical and Old-Time Remedies are new: they're real departments at Goodson, like wheelchairs, walkers, camphor and clove oil. Every item shows live stock. LIVE: search cough, then pick Home Medical.")

S["product"] = feature("product", "4 · Ordering · safety", "Safety checks before it reaches the cart", [
    ("Allergy check", "Margaret is allergic to aspirin, so aspirin is blocked."),
    ("Prescription lock", "Rx items unlock only after a doctor approves."),
    ("Sensible limits", "Quantity caps; tax only on non-prescription items."),
], "product", "A product page", "Open Low-Dose Aspirin as Margaret: the allergy block shows.",
    "SAKETH: Ordering a medicine is not like ordering a T-shirt. Margaret's profile says she's allergic to aspirin, so the aspirin page blocks her. Prescription items stay locked until a doctor approves them. LIVE: open aspirin as Margaret.")

S["order-code"] = code("order-code", "4 · Ordering · code", "Catching allergies by drug class", [
    ("Two tags", "The ingredient itself and its class (ibuprofen → NSAID)."),
    ("One pass", "Compare each allergy against both tags."),
    ("Answer", "The allergy that matched, or null if it’s safe."),
], """/** An ingredient plus its class, for matching. */
function tagsFor(ingredient: string): string[] {
  const name = ingredient.trim().toLowerCase();
  const drugClass = INGREDIENT_CLASS[name];
  return drugClass ? [name, drugClass] : [name];
}

/** Does any allergy match, directly or by class? */
export function findAllergyConflict(
  ingredient: string | null, allergies: string[]) {
  if (!ingredient) return null;
  const tags = tagsFor(ingredient);
  return allergies.find((a) =>
    tags.includes(a.trim().toLowerCase())) ?? null;
}""", "src/lib/domain/safety.ts",
    "SAKETH: Someone allergic to NSAIDs shouldn't buy ibuprofen even though the word NSAID isn't on the box. tagsFor gives each ingredient two tags: its own name and its drug class. Then findAllergyConflict checks each allergy against both. It returns the allergy that matched, so the page can say exactly why it's blocked.")

S["checkout"] = feature("checkout", "5 · Cart and checkout", "Pickup or delivery, in a few taps", [
    ("Cart", "Tax only on non-prescription items; optional spending limit."),
    ("Pickup times", "30-minute windows; full ones disappear."),
    ("Delivery", "Cumming ZIP codes only; free over $35."),
    ("Demo order", "Places a real order in the system; no card is charged."),
], "checkout", "The checkout page", "Add two items, pick a pickup time, press Place order.",
    "KESAV: The cart adds tax only on items that aren't prescriptions, and you can set a spending limit. At checkout you choose pickup with a time slot, or delivery inside Cumming. SAKETH: This is only a demo for now, but when we launch the website it will work and allow you to pay. LIVE: pick a time and press Place order.",
    img2="cart", alt2="The cart")

S["checkout-code"] = code("checkout-code", "5 · Cart and checkout · code", "Adding up an order, in whole cents", [
    ("One loop", "Two running totals: everything, and the taxable part."),
    ("Whole cents", "No rounding errors from decimals."),
    ("Rules in one place", "Tax and delivery fee each have their own function."),
], """/** Add up an order. One loop, two running totals. */
export function calculateOrderTotals(lines, method, rates) {
  let subtotalCents = 0;
  let taxableSubtotalCents = 0;
  for (const line of lines) {
    const lineTotal = line.unitPriceCents * line.quantity;
    subtotalCents += lineTotal;
    if (line.taxable) taxableSubtotalCents += lineTotal;
  }
  const taxCents =
    calculateTax(taxableSubtotalCents, rates.taxRateBps);
  const deliveryFeeCents =
    calculateDeliveryFee(subtotalCents, method, rates);
  return { subtotalCents, taxCents, deliveryFeeCents,
    totalCents: subtotalCents + taxCents + deliveryFeeCents };
}""", "src/lib/domain/pricing.ts (shortened)",
    "KESAV: All money is stored in whole cents, so there are no decimal rounding errors. One loop keeps two running totals: everything, and just the taxable part. Tax and delivery each have their own small function, and the database recalculates the total when the order is placed, so nobody can change the price in the browser.")

S["team"] = f"""<section id="team" data-transition="fade">
<div class="head"><p class="eyebrow">6 · Behind the counter</p><h2 class="title">The doctor and the admin</h2></div>
<div class="duo">
<div class="side">
<p class="who">Doctor</p>
<img class="shot" src="{IMG['doctor']}" alt="The doctor's prescriptions list" style="width:780px; height:488px">
<p class="body">Sees every prescription · approves, denies or asks a question · adds and edits products · messages the admin directly</p>
</div>
<div class="side">
<p class="who">Admin</p>
<img class="shot" src="{IMG['admin']}" alt="The admin business overview" style="width:780px; height:488px">
<p class="body">Everything the doctor can do · sales reports · audit log · user roles · store settings</p>
</div>
</div>
<p class="foot"><span class="live">LIVE</span> As the doctor, message the admin. Switch to the admin and reply.</p>
<p class="num"></p>
{notes('''SAKETH: On the left is the doctor. The doctor sees every prescription, approves or denies requests, can add
and edit products, and can text the admin directly. KESAV: On the right is the admin, which is Saketh and me. We can
do everything the doctor can, plus sales reports, an audit log of every change, user roles and store settings.
LIVE: send a message as the doctor, then reply as the admin.''')}
</section>"""

S["team-code"] = code("team-code", "6 · Behind the counter · code", "One database function sends a message", [
    ("Who’s asking", "Only staff, doctors and admins may send."),
    ("Checks", "A real teammate, not yourself, 1 to 1,000 characters."),
    ("Then save", "Only after every check passes; customers never see it."),
], """create function send_team_message(
    p_recipient uuid, p_body text)
returns uuid language plpgsql security definer as $$
declare v_me uuid := auth.uid(); v_id uuid;
begin
  if not is_care_team() then
    raise exception 'NOT_ALLOWED'; end if;
  if p_recipient = v_me then
    raise exception 'NOT_ALLOWED'; end if;
  if not is_team_member(p_recipient) then
    raise exception 'NOT_FOUND'; end if;
  if char_length(trim(p_body)) not between 1 and 1000 then
    raise exception 'BODY_LENGTH'; end if;
  insert into team_messages (sender_id, recipient_id, body)
  values (v_me, p_recipient, trim(p_body))
  returning id into v_id;
  return v_id;
end; $$;""", "supabase/migrations/…_partner_update.sql (shortened)",
    "KESAV: Team chat is saved by one database function. It runs four checks in order: are you on the care team, are you messaging someone other than yourself, is the other person really a teammate, and is the message between 1 and 1,000 characters. Only then does it insert the row. Because it's in the database, nobody can skip the checks.")

S["calm"] = feature("calm", "7 · Accessibility and Relax", "Easy to use, and a calm place too", [
    ("Accessibility menu", "Larger text, high contrast, reduce motion, big cursor."),
    ("English and Spanish", "Every page, one tap; works by keyboard only."),
    ("Relax: breathe", "A dandelion that loses a seed every second; orb; tide."),
    ("Relax: move", "Chair routines and a 5-4-3-2-1 grounding exercise."),
], "relax", "The Relax breathing studio", "Open Relax, press Begin, then turn on Reduce Motion.",
    "KESAV: The accessibility menu has larger text, high contrast, reduce motion and a big cursor, and the whole site works in English and Spanish. SAKETH: Relax is new. You breathe along with a scene: the dandelion loses one seed every second, and you can switch to a glass orb or a night tide. There are short chair routines and a grounding exercise too. LIVE: press Begin, then turn on Reduce Motion: the scene stops but the words keep guiding you.",
    img2="a11y", alt2="The accessibility menu")

S["calm-code"] = code("calm-code", "7 · Relax · code", "Where in the breath are we?", [
    ("A pattern", "Steps like inhale 4 s, hold 7 s, exhale 8 s."),
    ("Modulo", "Time wraps around the cycle so it repeats forever."),
    ("A level", "0 → 1 breathing in, 1 → 0 out; every scene reads it."),
], """export function breathAt(pattern, elapsed) {
  const cycle = pattern.reduce((sum, [, s]) => sum + s, 0);
  let pos = elapsed % cycle;
  for (const [phase, seconds] of pattern) {
    if (pos < seconds) {
      const k = ease(pos / seconds);
      const level = phase === "inhale" ? k
        : phase === "exhale" ? 1 - k
        : heldAfterInhale ? 1 : 0;
      return { phase, level,
        left: Math.ceil(seconds - pos) };
    }
    pos -= seconds;
  }
}""", "src/components/relax/breathing-studio.tsx (shortened)",
    "SAKETH: Each breathing pattern is a list of steps with seconds. Elapsed time modulo the cycle length tells us where we are in the current breath. We walk the steps until we find the one we're in, then return the phase name, the seconds left, and a level from 0 to 1. Every scene reads that same level, so the dandelion, the orb and the waves all breathe with you.")

S["survey"] = feature("survey", "8 · Symptom check and refills", "Goody reacts as you answer", [
    ("Goody", "Smiles when you’re fine; worried as answers get worse."),
    ("Red flags", "Chest pain? Emergency steps instead of the shop."),
    ("To the doctor", "Send your answers for a decision."),
    ("Refills", "Refills left, expiry, one-tap request."),
], "goody", "The symptom check with Goody worried", "Tick Headache, then Chest pain: watch Goody’s face.",
    "KESAV: The symptom check has a character, Goody. Goody's face changes as you answer: happy when you feel fine, concerned when the pain score goes up, and alarmed for red-flag symptoms like chest pain, which skip the shop and show emergency steps. The words say the same thing for screen readers. SAKETH: Refills shows how many refills are left and when each prescription expires. LIVE: tick Headache, then Chest pain.",
    img2="refills", alt2="The refills page")

S["survey-code"] = code("survey-code", "8 · Symptom check · code", "Turning answers into a mood", [
    ("Red flags win", "Any emergency answer is always “alarm”."),
    ("Then the pain score", "0–10 grouped into four moods."),
    ("Fever nudges", "100.4 °F or more makes it one step worse."),
], """export function moodFor({ step, symptoms, redFlags,
                         severity, temperature }) {
  if (redFlags > 0) return "alarm";
  let level = step >= 1
    ? severity <= 2 ? 0 : severity <= 4 ? 1
      : severity <= 6 ? 2 : 3
    : symptoms === 0 ? 0 : symptoms <= 2 ? 1 : 2;
  if (Number(temperature) >= 100.4) level += 1;
  return SCALE[Math.min(3, level)];
}
// SCALE = great, okay, meh, unwell, alarm""", "src/components/health/goody.tsx",
    "SAKETH: Goody's mood comes from one small function. Red flags always win: that's alarm. Otherwise, before the pain question we use how many symptoms you ticked; after it we group the 0-to-10 pain score. A fever nudges it one step worse. The face then morphs smoothly toward that mood.")

S["profile"] = feature("profile", "9 · Profile", "Everything about you, in one place", [
    ("Passkeys", "Add or remove Face ID and Touch ID devices."),
    ("Orders", "Track open orders and see receipts."),
    ("Prescriptions", "Directions, refills left and requests."),
    ("Health profile", "Allergies, medicines and family members."),
], "profile", "The profile page", "Open Profile, then Passkeys and Orders.",
    "KESAV: Profile brings everything together: your passkeys, orders, prescriptions, health profile and doctor requests, with live counts like 'one ready to refill'. LIVE: open Profile, then Passkeys.")

S["profile-code"] = code("profile-code", "9 · Profile · code", "Every private page starts with one line", [
    ("Not signed in?", "Send them to sign in, then back here."),
    ("Wrong role?", "A friendly “not allowed” page."),
    ("Otherwise", "The page gets the signed-in user."),
], """export async function requireRole(
  allowed: readonly Role[], returnTo?: string) {
  const user = await getSessionUser();
  if (!user) {
    redirect(returnTo
      ? `/login?next=${encodeURIComponent(returnTo)}`
      : "/login");
  }
  if (!allowed.includes(user.role)) redirect("/forbidden");
  return user;
}

// src/app/account/page.tsx
const user = await requireRole(
  ["customer", "staff", "doctor", "owner"], "/account");""", "src/lib/auth/session.ts",
    "KESAV: Every private page starts with requireRole. If you're not signed in, it sends you to sign in and remembers where you were going. If your role isn't allowed, you get a not-allowed page. Otherwise the page receives the user. Combined with the database rules, that's two locks on every page.")

S["close"] = f"""<section id="close" class="dark">
<p class="eyebrow">Thank you</p>
<p class="statement">“We Serve to Serve Again.”<br>Now online.</p>
<p class="lead">Kesav Garg · Saketh Kamalapuri · Questions welcome</p>
<p class="foot">goodson-ordering.vercel.app · github.com/kesavgarg/FBLA-26-27</p>
{notes('''KESAV: Goodson's motto is We Serve to Serve Again. We wanted to carry that service online. SAKETH: Thank
you. We're happy to take questions. (If there is time left, continue to the documentation slides.)''')}
</section>"""

S["docs-intro"] = f"""<section id="docs-intro" class="tint">
<div class="head"><p class="eyebrow">If we have time</p><h2 class="title">Our documentation</h2></div>
<p class="lead" style="max-width:1300px">Four documents explain how the program works, how the code is organized, what we built on, and who we credit.</p>
<div class="row">
<div class="stat"><p class="big">1</p><p class="cap">README</p></div>
<div class="stat"><p class="big">2</p><p class="cap">Source code guide</p></div>
<div class="stat"><p class="big">3</p><p class="cap">Libraries and templates</p></div>
<div class="stat"><p class="big">4</p><p class="cap">Attribution</p></div>
</div>
<p class="num"></p>
{notes('''Only if time is left. KESAV: We also wrote four documents. Each one is in the repository and as a PDF.''')}
</section>"""

S["doc-readme"] = doc("doc-readme", 1, "README", "presentation/documentation/1-README.pdf · README.md", "doc-readme", [
    ("What it does", "Every feature, by customer, staff, doctor and admin."),
    ("Getting started", "Run it locally; the demo accounts."),
    ("How it’s built", "Next.js, Supabase, passkeys, three layers of protection."),
    ("Limits and future work", "What’s simulated and what comes next."),
], "SAKETH: The README is the front page: what the program does for each kind of user, how to run it, how it's built, and its limits.")
S["doc-source"] = doc("doc-source", 2, "Source code guide", "presentation/documentation/2-Source-Code.pdf · docs/source-code.md", "doc-source", [
    ("How the code is organized", "Pages, components, actions, rules, database."),
    ("Comments and naming", "Plain-English comments on every file."),
    ("Where each feature lives", "A map from feature to file."),
    ("Running it", "Commands for tests and the app."),
], "KESAV: The source code guide explains the layers, our naming and comment rules, and a map from every feature to the file it lives in.")
S["doc-libraries"] = doc("doc-libraries", 3, "Libraries and templates", "presentation/documentation/3-Libraries-and-Templates.pdf · docs/libraries.md", "doc-libraries", [
    ("Runtime libraries", "What ships with the site, and why."),
    ("Development tools", "Testing and checking tools (not shipped)."),
    ("Services and fonts", "Supabase, Vercel, Inter and Fraunces."),
    ("Templates", "What we started from, and what we wrote ourselves."),
], "SAKETH: The libraries document lists every library and service we used, why we chose it, and which parts we wrote ourselves.")
S["doc-attribution"] = doc("doc-attribution", 4, "Attribution", "presentation/documentation/4-Attribution.pdf · docs/attribution.md", "doc-attribution", [
    ("Business facts", "Where each fact about Goodson came from."),
    ("Images and effects", "Photo credits and adapted visual effects."),
    ("Health information", "Sources for the safety rules."),
    ("Assistance", "Competition guidelines and development help."),
], "KESAV: Attribution credits everything we didn't make: facts about Goodson, photos, visual effects, health sources, and development help.")

S["future"] = f"""<section id="future" class="tint">
<div class="head"><p class="eyebrow">If we have time</p><h2 class="title">What’s next, and how we built it</h2></div>
<div class="row" style="align-items:stretch">
<div class="card req"><p class="who">Things we can add</p>
<p class="body">• Real payments through a payment provider</p>
<p class="body">• Text and email dose reminders</p>
<p class="body">• An iPhone app for real Apple Health data</p>
<p class="body">• Family profiles: order for a child or parent</p>
<p class="body">• Hand-off when a doctor hasn’t answered in time</p>
<p class="body">• Goodson’s own shelf photos</p>
</div>
<div class="card"><p class="who">How we made it</p>
<p class="body">• Called Goodson and listed what they need</p>
<p class="body">• Planned the screens and the database first</p>
<p class="body">• Built in phases: shop → health → staff → owner</p>
<p class="body">• Next.js, React, TypeScript, Supabase, Vercel</p>
<p class="body">• Unit and browser tests after every phase</p>
<p class="body">• Tested with fictional patients only</p>
</div>
</div>
<p class="num"></p>
{notes('''SAKETH: Next we'd add real payments, dose reminders by text, an iPhone app for real Apple Health data, and
family profiles. KESAV: We built it by talking to Goodson first, planning the screens and the database, then
building in phases with tests after each one.''')}
</section>"""

ORDER = ["cover", "partner", "landing", "landing-code", "login", "login-code", "dashboard", "dashboard-code", "shop", "product",
         "order-code", "checkout", "checkout-code", "team", "team-code", "calm", "calm-code", "survey", "survey-code", "profile",
         "profile-code", "close", "docs-intro", "doc-readme", "doc-source", "doc-libraries", "doc-attribution", "future"]
assert set(ORDER) == set(S), set(S) ^ set(ORDER)

EXTRA_CSS = """
/* 2026-12 rebuild */
.names { font-size: 30px; font-weight: 600; color: #F2F7FB; }
.statement-sm { font-family: 'Fraunces', Georgia, serif; font-size: 40px; font-weight: 600; color: var(--action); }
.live { display: inline-block; background: var(--amber); color: #FFFFFF; font-weight: 700; font-size: 20px; letter-spacing: 2px; border-radius: 8px; padding: 2px 10px; margin-right: 10px; }
.foot { width: 1500px; }
.stack { position: relative; width: 900px; height: 640px; flex: none; }
.stack .shot { position: absolute; left: 0; top: 0; }
.stack .shot.back { left: 300px; top: 270px; }
.duo { display: flex; gap: 72px; }
.duo .side { flex: 1; display: flex; flex-direction: column; gap: 20px; }
.duo .who { font-size: 30px; font-weight: 700; color: var(--action); }
.duo .body { font-size: 26px; }
.card .who { font-size: 24px; }
.card .body + .body { margin-top: -6px; }
.shot.page { object-fit: contain; background: #FFFFFF; flex: none; }
.point h3 { font-size: 32px; }
.point .body { font-size: 26px; }
.split .col { gap: 24px; }
"""


def main():
    SLIDES.mkdir(parents=True, exist_ok=True)
    for old in SLIDES.glob("*.html"):
        if old.stem not in S:
            old.unlink()
    for sid, body in S.items():
        (SLIDES / f"{sid}.html").write_text(body + "\n")
    deck = json.loads((ROOT / "deck.json").read_text())
    deck["order"] = ORDER
    deck["cover"] = "cover"
    deck["sections"] = {
        "s1": {"description": "Who we are and why Goodson.", "start": "cover"},
        "s2": {"description": "Landing, sign-in and the dashboard: features, live, code.", "start": "landing"},
        "s3": {"description": "Ordering, checkout and the people behind the counter.", "start": "shop"},
        "s4": {"description": "Accessibility, Relax, symptom check, refills and profile.", "start": "calm"},
        "s5": {"description": "The close.", "start": "close"},
        "s6": {"description": "If we have time: documentation, future work and how we built it.", "start": "docs-intro"},
    }
    (ROOT / "deck.json").write_text(json.dumps(deck, indent=2, ensure_ascii=False) + "\n")
    css = (ROOT / "deck.css").read_text()
    marker = "/* 2026-12 rebuild */"
    if marker in css:
        css = css[: css.index(marker)].rstrip() + "\n"
    (ROOT / "deck.css").write_text(css + EXTRA_CSS)
    print(len(S), "slides")


main()
