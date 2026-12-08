"""Build the FBLA 2026-27 slide deck as an editable .pptx (imports cleanly into Canva).

Usage:
  presentation/.venv-pptx/bin/python presentation/deck-source/build_pptx.py <shots_dir> <docs_png_dir> <out.pptx>

Every text box stays editable in Canva / PowerPoint / Keynote. Code is real text
(Roboto Mono) with line numbers, so you can point at "line 3" while talking.
Fonts used are all in Canva's library: DM Serif Display, Inter, Roboto Mono.
"""
import re
import sys
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

SHOTS = Path(sys.argv[1])
DOCS = Path(sys.argv[2])
OUT = Path(sys.argv[3])

NAVY = RGBColor(0x0B, 0x1E, 0x30)
INK = RGBColor(0x18, 0x32, 0x4B)
MUTED = RGBColor(0x4A, 0x60, 0x75)
SKY = RGBColor(0xA9, 0xD8, 0xF5)
SKY_SOFT = RGBColor(0xEA, 0xF4, 0xFB)
ACTION = RGBColor(0x1F, 0x6F, 0xA8)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
LINE = RGBColor(0xCF, 0xE4, 0xF3)
CODE_BG = RGBColor(0x07, 0x15, 0x24)
CODE_TXT = RGBColor(0xD9, 0xEE, 0xFB)
CODE_CMT = RGBColor(0x7F, 0xA7, 0xC4)
CODE_KW = RGBColor(0x8C, 0xCF, 0xFF)
CODE_STR = RGBColor(0xF2, 0xC9, 0x8B)
CODE_NUM = RGBColor(0x4E, 0x6B, 0x86)
AMBER = RGBColor(0xC7, 0x7A, 0x16)

SERIF, SANS, MONO = "DM Serif Display", "Inter", "Roboto Mono"
W, H = Inches(13.333), Inches(7.5)

prs = Presentation()
prs.slide_width, prs.slide_height = W, H
BLANK = prs.slide_layouts[6]


# ---------- small helpers ---------------------------------------------------
def bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def box(slide, x, y, w, h, fill=None, line=None, shape=MSO_SHAPE.RECTANGLE, radius=None):
    s = slide.shapes.add_shape(shape, x, y, w, h)
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        s.fill.fore_color.rgb = fill
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line
        s.line.width = Pt(1)
    if radius is not None and shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = radius
    s.shadow.inherit = False
    return s


def text(slide, x, y, w, h, runs, size=16, color=INK, font=SANS, bold=False, align=PP_ALIGN.LEFT,
         anchor=MSO_ANCHOR.TOP, spacing=1.12, after=0):
    """runs: str, or list of paragraphs; a paragraph is str or list of (text, {opts})."""
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    paras = runs if isinstance(runs, list) else [runs]
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = spacing
        p.space_after = Pt(after)
        parts = para if isinstance(para, list) else [(para, {})]
        for t, o in parts:
            r = p.add_run()
            r.text = t
            f = r.font
            f.name = o.get("font", font)
            f.size = Pt(o.get("size", size))
            f.bold = o.get("bold", bold)
            f.italic = o.get("italic", False)
            f.color.rgb = o.get("color", color)
    return tb


def picture(slide, path, x, y, w=None, h=None, border=True):
    pic = slide.shapes.add_picture(str(path), x, y, width=w, height=h)
    if border:
        pic.line.color.rgb = LINE
        pic.line.width = Pt(1)
    return pic


def shot(name):
    for ext in (".jpg", ".png"):
        p = SHOTS / f"{name}{ext}"
        if p.exists():
            return p
    raise FileNotFoundError(name)


def kicker(slide, label, color=ACTION):
    text(slide, Inches(0.7), Inches(0.5), Inches(8), Inches(0.35), label.upper(), size=12, color=color, bold=True)


def title(slide, t, color=INK, y=0.82, size=36):
    text(slide, Inches(0.7), Inches(y), Inches(11.9), Inches(0.9), t, size=size, color=color, font=SERIF)


def footer(slide, n, dark=False):
    c = CODE_NUM if dark else MUTED
    text(slide, Inches(0.7), Inches(7.0), Inches(6), Inches(0.3), "Goodson Drug Co. · Digital Ordering Platform", size=10, color=c)
    text(slide, Inches(11.6), Inches(7.0), Inches(1.0), Inches(0.3), str(n), size=10, color=c, align=PP_ALIGN.RIGHT)


def bullets(slide, x, y, w, items, size=17, gap=10, color=INK, lead_color=INK):
    """items: list of (lead, rest)."""
    paras = []
    for lead, rest in items:
        paras.append([(lead + "  ", {"bold": True, "color": lead_color}), (rest, {"color": color})])
    return text(slide, x, y, w, Inches(4.8), paras, size=size, after=gap, spacing=1.15)


def live_tag(slide, label, x=Inches(0.7), y=Inches(6.35)):
    width = Inches(min(6.0, 1.15 + 0.098 * len(label)))
    pill = box(slide, x, y, width, Inches(0.42), fill=SKY_SOFT, shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.5)
    tf = pill.text_frame
    tf.margin_left = Inches(0.16)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    r = p.add_run()
    r.text = "LIVE  ·  " + label
    r.font.name, r.font.size, r.font.bold, r.font.color.rgb = SANS, Pt(12), True, ACTION
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE


KW = re.compile(
    r"(\b(?:export|function|async|await|const|let|return|if|else|for|of|throw|new|try|catch|type|import|from|"
    r"create|policy|on|for|select|to|using|with|check|update|or|replace|returns|language|security|definer|"
    r"declare|begin|end|raise|exception|insert|into|values|not|between|switch|case|default)\b)"
)
STR = re.compile(r"(\"[^\"]*\"|'[^']*'|`[^`]*`)")


def code_runs(line):
    s = line.strip()
    if s.startswith(("//", "/*", "*", "--")):
        return [(line, {"color": CODE_CMT, "italic": True})]
    out, i = [], 0
    # split off a trailing // comment
    cmt = ""
    m = re.search(r"\s//\s", line)
    if m:
        line, cmt = line[: m.start()], line[m.start():]
    tokens = re.split(r"(\"[^\"]*\"|'[^']*'|`[^`]*`)", line)
    for tok in tokens:
        if not tok:
            continue
        if STR.fullmatch(tok):
            out.append((tok, {"color": CODE_STR}))
        else:
            for part in KW.split(tok):
                if not part:
                    continue
                out.append((part, {"color": CODE_KW, "bold": True} if KW.fullmatch(part) else {"color": CODE_TXT}))
    if cmt:
        out.append((cmt, {"color": CODE_CMT, "italic": True}))
    return out


def code_block(slide, x, y, w, h, label, code, size=13):
    panel = box(slide, x, y, w, h, fill=CODE_BG, line=RGBColor(0x1E, 0x3A, 0x55), shape=MSO_SHAPE.ROUNDED_RECTANGLE, radius=0.03)
    text(slide, x + Inches(0.3), y + Inches(0.18), w - Inches(0.6), Inches(0.3), label, size=11, color=SKY, font=MONO)
    lines = code.strip("\n").split("\n")
    longest = max(len(ln) for ln in lines) + 4  # + line-number gutter
    avail_pt = (w - Inches(0.6)) / 12700
    size = min(size, avail_pt / (0.61 * longest))
    if size < 10.5:
        print(f"WARNING: code too wide ({longest} chars) -> {size:.1f}pt in {label}")
    paras = []
    for i, ln in enumerate(lines, 1):
        paras.append([(f"{i:>2}  ", {"color": CODE_NUM, "font": MONO})] + [(t, dict(o, font=MONO)) for t, o in code_runs(ln)])
    text(slide, x + Inches(0.3), y + Inches(0.6), w - Inches(0.45), h - Inches(0.75), paras, size=size, spacing=1.12)
    return panel


def notes_card(slide, x, y, w, items, dark=True):
    """Numbered 'what to notice' callouts beside the code."""
    paras = []
    for n, (lead, rest) in enumerate(items, 1):
        paras.append([(f"{n}  ", {"bold": True, "color": SKY if dark else ACTION, "size": 15}),
                      (lead + " ", {"bold": True, "color": WHITE if dark else INK}),
                      (rest, {"color": RGBColor(0xC4, 0xDA, 0xEA) if dark else MUTED})])
    text(slide, x, y, w, Inches(5), paras, size=15, after=14, spacing=1.18)


def notes(slide, body):
    slide.notes_slide.notes_text_frame.text = body


# ---------- slide builders --------------------------------------------------
N = [0]


def new(dark=False):
    s = prs.slides.add_slide(BLANK)
    bg(s, NAVY if dark else WHITE)
    N[0] += 1
    return s


def feature_slide(section, heading, items, img, live, speaker_notes, img2=None):
    s = new()
    box(s, 0, 0, W, Inches(0.16), fill=NAVY)
    kicker(s, section)
    title(s, heading)
    bullets(s, Inches(0.7), Inches(2.0), Inches(4.7), items, size=16, gap=12)
    live_tag(s, live)
    if img2:
        picture(s, shot(img), Inches(5.75), Inches(1.95), w=Inches(6.6))
        box(s, Inches(9.38), Inches(4.3), Inches(3.5), Inches(2.31), fill=WHITE, line=NAVY)
        picture(s, shot(img2), Inches(9.48), Inches(4.4), w=Inches(3.3), border=False)
    else:
        picture(s, shot(img), Inches(5.75), Inches(1.95), w=Inches(6.9))
    footer(s, N[0])
    notes(s, speaker_notes)
    return s


def code_slide(section, heading, label, code, callouts, speaker_notes, size=13, code_w=7.7):
    s = new(dark=True)
    kicker(s, section, color=SKY)
    title(s, heading, color=WHITE)
    code_block(s, Inches(0.7), Inches(1.9), Inches(code_w), Inches(4.85), label, code, size=size)
    notes_card(s, Inches(0.7 + code_w + 0.45), Inches(2.0), Inches(12.63 - 0.7 - code_w - 0.45), callouts)
    footer(s, N[0], dark=True)
    notes(s, speaker_notes)
    return s


# ---------- 1. Intro ----------------------------------------------------------
s = new(dark=True)
text(s, Inches(0.7), Inches(0.6), Inches(6), Inches(0.35), "FBLA INTRODUCTION TO PROGRAMMING · 2026–27", size=12, color=SKY, bold=True)
text(s, Inches(0.7), Inches(1.0), Inches(6.2), Inches(1.4), ["Goodson Drug Co.", "Digital Ordering Platform"], size=32, color=WHITE, font=SERIF, spacing=1.0)
text(s, Inches(0.7), Inches(2.6), Inches(6), Inches(0.4),
     [[("Kesav Garg", {"bold": True}), ("   &   ", {"color": SKY}), ("Saketh Kamalapuri", {"bold": True})]], size=18, color=WHITE)
bullets(s, Inches(0.7), Inches(3.45), Inches(5.9), [
    ("A real partner, not a made-up brand.", "Goodson has served downtown Cumming since 1959, so we built for real customers and real problems."),
    ("We got on a call with them.", "We asked what people come in for and what they wanted online, then shaped the ordering system around it."),
    ("Then we improved on it.", "Their current site is information only. Ours lets you shop, refill, and get a doctor's approval online."),
], size=14.5, gap=10, color=RGBColor(0xC4, 0xDA, 0xEA), lead_color=WHITE)
picture(s, shot("01-landing"), Inches(7.0), Inches(1.15), w=Inches(5.75), border=False)
text(s, Inches(7.0), Inches(4.9), Inches(5.75), Inches(0.4), "goodson-ordering.vercel.app", size=12, color=SKY, align=PP_ALIGN.CENTER)
text(s, Inches(0.7), Inches(6.85), Inches(12), Inches(0.4),
     "Independent student project. Goodson does not sponsor or endorse it; patients, doctors and prices are fictional.",
     size=10, color=CODE_NUM)
notes(s, "Names, partner, why a real partner, the call, what we tailored and improved. Then switch to the live site.")

# ---------- 2–3. Landing page --------------------------------------------------
feature_slide("01 · First impression", "The landing page", [
    ("Goodson, front and center.", "The interactive wordmark, the 1959 story, the motto and the hours greet you first."),
    ("Easy to get around.", "Glass tabs slide to the page you pick; on a phone they move to the bottom."),
    ("Help that answers back.", "A help assistant answers questions like ‘How do I refill?’ right on the page."),
    ("English or Spanish.", "One switch changes the whole site."),
], "01-landing", "Scroll home → drag the glass tab → open Help", "Landing features. Switch tabs to the live site.")

code_slide("01 · First impression", "How the landing page decides what to show", "src/app/page.tsx  +  src/lib/auth/roles.ts", '''
export default async function HomePage() {
  const [{ t, locale }, user] = await Promise.all([
    getDictionary(), getSessionUser(),
  ]);
  // Signed-in visitors skip the public page
  if (user) redirect(homePathForRole(user.role));
  ...
}

export function homePathForRole(role: Role): string {
  switch (role) {
    case "staff":  return "/staff";
    case "doctor": return "/doctor";
    case "owner":  return "/owner";
    default:       return "/dashboard"; // least access
  }
}''', [
    ("Two jobs at once.", "Lines 2–4 load the language and the signed-in user in parallel, so the page is fast."),
    ("One home per role.", "Line 6 sends signed-in people straight to their own workspace."),
    ("Safe default.", "Line 15: anything unexpected is treated as a customer, the role with the least access."),
], "Landing code.")

# ---------- 4–5. Sign-in, passkeys, users, database -------------------------
feature_slide("02 · Sign-in & users", "Passkeys, four kinds of users, one database", [
    ("Touch ID or Face ID.", "Sign in with a passkey. Your fingerprint never leaves the device; we only keep a public key."),
    ("Four roles.", "Customer, staff, doctor and admin each get their own workspace."),
    ("Checked input.", "Sign-up checks the format (a real email, a real date) and the meaning (not born in the future, 13 or older)."),
    ("A real database.", "Supabase Postgres: 20+ tables, and every table checks who's asking."),
], "02-login", "Sign in with a passkey → show a sign-up error", "Sign-in features.", img2="02b-register-errors")

s = new(dark=True)
kicker(s, "02 · Sign-in & users", color=SKY)
title(s, "Two locks: the page and the database", color=WHITE)
code_block(s, Inches(0.7), Inches(1.9), Inches(6.3), Inches(2.75), "src/components/auth/passkey-sign-in.tsx  (shortened)", '''
const supabase = getSupabaseBrowserClient();
// Asks the device for Touch ID / Face ID
const { data, error } =
  await supabase.auth.signInWithPasskey();
if (error || !data?.session) throw error;
window.location.assign("/auth/continue");''', size=12)
code_block(s, Inches(0.7), Inches(4.8), Inches(6.3), Inches(1.95), "supabase/migrations/…_security.sql", '''
-- Row-level security: read only your own profile
create policy "profiles: read own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));''', size=11.5)
code_block(s, Inches(7.2), Inches(1.9), Inches(5.45), Inches(4.85), "src/lib/validation/auth.ts  (shortened)", '''
// Syntactic: the right shape
.regex(/^\\d{4}-\\d{2}-\\d{2}$/, "dobInvalid")
// No impossible dates like Feb 30
.refine((v) => isRealDate(v), "dobInvalid")
// Semantic: does it make sense?
.refine((v) => toDate(v) <= today,
        "dobFuture")
.refine((v) => age(v, today) <= 120,
        "dobTooOld")
.refine((v) => age(v, today) >= 13,
        "dobTooYoung")''', size=12)
footer(s, N[0], dark=True)
notes(s, "Sign-in code: passkey, RLS policy, two-level validation (shortened).")

# ---------- 6–7. Dashboard ----------------------------------------------------
feature_slide("03 · Customer dashboard", "Your day, at a glance", [
    ("Medicine schedule.", "Every prescription becomes clock times. Tap ‘Mark taken’ and the ring fills in."),
    ("Weekly progress.", "Bars show how many doses you took each day this week."),
    ("One inbox.", "Notes from the pharmacy and the doctor, each with its own icon."),
    ("Next steps.", "Your open orders, refills and doctor requests, in one place."),
], "03-dashboard", "As Margaret → Mark taken → ring and bar update", "Dashboard features.")

code_slide("03 · Customer dashboard", "Turning ‘twice daily’ into clock times", "src/lib/domain/doses.ts  (shortened)", '''
/** Turn written directions into dose times. */
export function doseTimesFor(directions: string): DoseTime[] {
  const text = directions.toLowerCase();
  const every = text.match(/every\\s+(\\d{1,2})\\s+hours?/);
  if (every) { /* space doses evenly from 7 AM */ }
  // Most specific pattern first
  if (/four times|\\bqid\\b/.test(text))
    return ["08:00", "12:00", "16:00", "20:00"];
  if (/three times|\\btid\\b/.test(text))
    return ["08:00", "14:00", "20:00"];
  if (/twice daily|\\bbid\\b/.test(text)) return ["09:00", "21:00"];
  if (/bedtime|nightly/.test(text)) return ["21:30"];
  if (/once daily|daily/.test(text)) return ["09:00"];
  return []; // unknown → "follow the label"
}''', [
    ("Reads plain words.", "Lowercases the label, then matches common patterns with regular expressions."),
    ("Order matters.", "Most specific first, so ‘four times daily’ never matches plain ‘daily’."),
    ("No guessing.", "Line 14 returns an empty list, and the screen says ‘follow the label’."),
    ("Pure function.", "No database, no clock, so every pattern has a unit test."),
], "Dashboard code.", size=12)

# ---------- 8–9. Ordering -----------------------------------------------------
feature_slide("04 · Ordering", "A real pharmacy shop", [
    ("Search, filter, sort.", "Live stock on every product. Low stock and sold-out are shown before you try."),
    ("Goodson's real departments.", "Home Medical and Old-Time Remedies: wheelchairs, walkers, camphor, clove oil."),
    ("Safety first.", "Your allergies block unsafe products, and prescription items stay locked until a doctor approves."),
], "05-shop", "Search ‘cough’ → Home Medical → an allergy block", "Ordering features.", img2="08-product")

code_slide("04 · Ordering", "Catching allergies by drug class", "src/lib/domain/safety.ts  (shortened)", '''
/** Every ingredient gets two tags: name and drug class. */
function tagsFor(ingredient: string): string[] {
  const name = ingredient.trim().toLowerCase();
  const drugClass = INGREDIENT_CLASS[name]; // ibuprofen → "nsaid"
  return drugClass ? [name, drugClass] : [name];
}

/** Does any allergy match, directly or by class? */
export function findAllergyConflict(ingredient, allergies) {
  if (!ingredient) return null;
  const tags = tagsFor(ingredient);
  return allergies.find((a) =>
    tags.includes(a.trim().toLowerCase())) ?? null;
}''', [
    ("Two tags.", "Line 5 returns the name and its class, so an ‘NSAID’ allergy still blocks ibuprofen."),
    ("Returns the reason.", "Lines 12–13 return the allergy that matched, so the page can say why."),
    ("Checked twice.", "The database runs the same rule when you check out, so it can't be skipped."),
], "Ordering code.", size=12.5)

# ---------- 10–11. Cart & checkout -------------------------------------------
feature_slide("05 · Cart & checkout", "Cart and checkout", [
    ("Honest totals.", "Tax only on non-prescription items, a delivery fee, and a free-delivery threshold."),
    ("Spending limit.", "Set a budget, and the cart warns you before you go over it."),
    ("Pickup or delivery.", "Choose a 30-minute pickup slot, or delivery inside Cumming."),
    ("Demo order.", "Place an order and track it live. Payments turn on when the site launches."),
], "09-cart", "Add 2 items → checkout → Place order", "Cart + checkout features.", img2="10-checkout")

code_slide("05 · Cart & checkout", "Adding up an order without rounding errors", "src/lib/domain/pricing.ts  (shortened)", '''
export function calculateOrderTotals(lines, method, rates) {
  let subtotalCents = 0;
  let taxableSubtotalCents = 0;
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError(`Invalid quantity: ${line.quantity}`);
    }
    const lineTotal = line.unitPriceCents * line.quantity;
    subtotalCents += lineTotal;
    if (line.taxable) taxableSubtotalCents += lineTotal; // OTC
  }
  const taxCents =
    calculateTax(taxableSubtotalCents, rates.taxRateBps);
  const deliveryFeeCents =
    calculateDeliveryFee(subtotalCents, method, rates);
  return { subtotalCents, taxCents, deliveryFeeCents,
    totalCents: subtotalCents + taxCents + deliveryFeeCents };
}''', [
    ("Whole cents.", "Money is stored as integers, so 0.1 + 0.2 never becomes 0.30000000000000004."),
    ("One loop, two totals.", "Everything, and just the taxable part (line 10)."),
    ("Bad input stops here.", "Line 5 rejects a quantity of 0, −1 or 1.5."),
    ("Server has the last word.", "The database recalculates the price when the order goes through."),
], "Checkout code.", size=11.5)

# ---------- 12–13. Doctor & admin (split) ------------------------------------
s = new()
box(s, 0, 0, W, Inches(0.16), fill=NAVY)
kicker(s, "06 · The other side")
title(s, "The doctor and the admin")
box(s, Inches(6.62), Inches(1.95), Pt(1.5), Inches(4.85), fill=LINE)
for col, (who, img, items) in enumerate([
    ("DOCTOR", "21-doctor-prescriptions", [
        ("Prescriptions.", "Sees what patients added; approves, asks for info, or denies."),
        ("Products.", "Adds and edits products and stock."),
        ("Team chat.", "Messages the admin directly."),
    ]),
    ("ADMIN", "27-admin-reports", [
        ("Everything the doctor can.", "Plus orders, refills and pickup."),
        ("Reports.", "Pick any date range; export CSV or print."),
        ("Control.", "Audit log of every change, user roles, store settings."),
    ]),
]):
    x = Inches(0.7 + col * 6.2)
    text(s, x, Inches(1.95), Inches(5.6), Inches(0.35), who, size=13, color=ACTION, bold=True)
    picture(s, shot(img), x, Inches(2.35), w=Inches(5.2))
    bullets(s, x, Inches(5.72), Inches(5.6), items, size=12, gap=2)
footer(s, N[0])
notes(s, "Split slide: doctor left, admin right.")

code_slide("06 · The other side", "Team chat: four checks before a message is saved", "supabase/migrations/…_partner_update.sql  (shortened)", '''
create or replace function public.send_team_message(
  p_recipient uuid, p_body text)
returns uuid language plpgsql
security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
begin
  if not public.is_care_team() then raise exception 'NOT_ALLOWED'; end if;
  if p_recipient = v_me then raise exception 'NOT_ALLOWED'; end if;
  if not public.is_team_member(p_recipient)
    then raise exception 'NOT_FOUND'; end if;
  if char_length(trim(coalesce(p_body, ''))) not between 1 and 1000
    then raise exception 'BODY_LENGTH'; end if;
  insert into public.team_messages (sender_id, recipient_id, body)
  values (v_me, p_recipient, trim(p_body));
end; $$;''', [
    ("Lines 8–13: four checks.", "On the team? Not yourself? Is the other person a teammate? 1–1,000 characters?"),
    ("Lives in the database.", "No page, script or browser can skip these rules."),
    ("Friendly errors.", "NOT_ALLOWED and BODY_LENGTH turn into plain-language messages on screen."),
], "Team chat code.", size=11, code_w=8.1)

# ---------- 14–15. Accessibility & Relax -------------------------------------
feature_slide("07 · Accessibility & calm", "Built for everyone, and a place to breathe", [
    ("Accessibility menu.", "Larger text, high contrast, reduced motion and a big cursor."),
    ("Keyboard and screen readers.", "Every control works without a mouse and has a label."),
    ("Relax.", "Breathe along with a dandelion, a glass orb or a night tide; chair stretches and grounding too."),
    ("Respects Reduce Motion.", "Scenes stop, but the words still guide you."),
], "12-relax-dandelion", "Relax → Begin → turn on Reduce Motion", "Accessibility + Relax features.", img2="15b-a11y-menu")

code_slide("07 · Accessibility & calm", "One number drives every breathing scene", "src/components/relax/breathing-studio.tsx  (shortened)", '''
/** Where in the pattern we are after `elapsed` seconds. */
export function breathAt(pattern, elapsed) {
  const cycle = pattern.reduce((sum, [, s]) => sum + s, 0);
  let pos = elapsed % cycle; // repeat forever
  for (const [phase, seconds] of pattern) {
    if (pos < seconds) {
      const t = ease(pos / seconds); // smooth, never jerky
      const level = phase === "inhale" ? t
                  : phase === "exhale" ? 1 - t : 1;
      return { phase, left: Math.ceil(seconds - pos), level };
    }
    pos -= seconds;
  }
}''', [
    ("A pattern is a list.", "Each step is a phase and a number of seconds, like [‘inhale’, 4]."),
    ("Modulo (line 4).", "Time % cycle length tells us where we are in the breath, forever."),
    ("One level, 0 to 1.", "Every scene grows or shrinks with that one number."),
], "Relax code.", size=12.5)

# ---------- 16–17. Survey & refills ------------------------------------------
feature_slide("08 · Symptom check & refills", "A guided check-up and one-tap refills", [
    ("Meet Goody.", "Goody smiles when you're fine and gets more worried as answers get worse."),
    ("Red flags win.", "Chest pain skips the shop and shows emergency steps, in words for screen readers too."),
    ("Refills.", "See refills left and expiry dates, then request one with a single tap."),
], "17-survey-goody", "Tick Headache → then Chest pain → Refills", "Survey + refills features.", img2="19-refills")

code_slide("08 · Symptom check & refills", "Safety rules first", "goody.tsx (shortened)  +  refills.ts", '''
export function moodFor({ redFlags, severity, temperature }) {
  if (redFlags > 0) return "alarm"; // safety rule: always wins
  let level = severity <= 2 ? 0 : severity <= 4 ? 1
            : severity <= 6 ? 2 : 3;
  if (hasFever(temperature)) level += 1; // one step worse
  return SCALE[Math.min(level, 3)];
}

export function getRefillEligibility(rx, patientId, today) {
  if (rx.patientId !== patientId) return "wrong_patient";
  if (rx.status !== "active") return "inactive";
  if (isExpired(rx.expiresOn, today)) return "expired";
  if (rx.refillsRemaining <= 0) return "no_refills";
  if (rx.hasOpenRefill) return "in_progress";
  return "eligible";
}''', [
    ("Line 2.", "Any red flag means ‘alarm’, no matter what else was answered."),
    ("Lines 3–5.", "Pain score sets the level; a fever bumps it up one."),
    ("Lines 10–15.", "Each refill rule has its own reason, so the page can explain ‘expired’ vs ‘no refills left’."),
], "Survey + refills code (moodFor shortened).", size=11.5)

# ---------- 18–19. Profile ----------------------------------------------------
feature_slide("09 · Profile", "Everything about you, in one place", [
    ("Passkeys.", "Add a passkey for this device, or remove an old one."),
    ("Orders.", "Every order with a live tracker; cancel while it's still being prepared."),
    ("Prescriptions.", "Refills left, expiry, and the doctor's notes."),
    ("Health and requests.", "Allergies, current medicines and doctor requests; the counts update live."),
], "04-profile", "Profile → Passkeys → Orders", "Profile features.", img2="04b-security")

code_slide("09 · Profile", "Every private page starts with one line", "src/lib/auth/session.ts", '''
/**
 * Use at the top of every protected page and Server Action.
 * Signed out → /login. Wrong role → /forbidden.
 */
export async function requireRole(
  allowed: readonly Role[], returnTo?: string) {
  const user = await getSessionUser();
  if (!user) {
    redirect(returnTo
      ? `/login?next=${encodeURIComponent(returnTo)}`
      : "/login");
  }
  if (!allowed.includes(user.role)) {
    redirect("/forbidden");
  }
  return user;
}''', [
    ("Signed out?", "Lines 8–11 send you to sign in, then returnTo brings you back."),
    ("Wrong role?", "Line 13: a customer can't open the admin pages."),
    ("Lock #1 of 2.", "The database row rules are lock #2, so data stays safe even if a page had a bug."),
], "Profile code.", size=12.5)

# ---------- 20. Thank you -----------------------------------------------------
s = new(dark=True)
text(s, Inches(0.7), Inches(2.2), Inches(11.9), Inches(1.2), "“We Serve to Serve Again.”", size=54, color=WHITE, font=SERIF, align=PP_ALIGN.CENTER)
text(s, Inches(0.7), Inches(3.55), Inches(11.9), Inches(0.5), "Goodson's motto since 1959, now online.", size=18, color=SKY, align=PP_ALIGN.CENTER)
text(s, Inches(0.7), Inches(4.6), Inches(11.9), Inches(0.6), "Thank you. Questions?", size=30, color=WHITE, font=SERIF, align=PP_ALIGN.CENTER)
text(s, Inches(0.7), Inches(5.4), Inches(11.9), Inches(0.4), "Kesav Garg  ·  Saketh Kamalapuri  ·  goodson-ordering.vercel.app",
     size=14, color=RGBColor(0xC4, 0xDA, 0xEA), align=PP_ALIGN.CENTER)
notes(s, "Close. Optional slides follow if there is time.")

# ---------- 21–25. Documentation (optional) -----------------------------------
s = new()
box(s, 0, 0, W, Inches(0.16), fill=NAVY)
kicker(s, "If we have time · Documentation")
title(s, "Our documentation")
docs = [("1-README", "README"), ("2-Source-Code", "Source code guide"), ("3-Libraries-and-Templates", "Libraries & templates"), ("4-Attribution", "Attribution")]
for i, (f, label) in enumerate(docs):
    x = Inches(0.7 + i * 3.05)
    picture(s, DOCS / f"{f}.png", x, Inches(2.0), h=Inches(3.85))
    text(s, x, Inches(6.0), Inches(2.9), Inches(0.4), label, size=15, color=INK, bold=True)
footer(s, N[0])
notes(s, "Intro to the four documents.")

DOC_DETAIL = [
    ("1-README", "README", "The front page of the project", [
        ("What it does.", "Features for customers, staff, the doctor and the owner."),
        ("How to run it.", "Setup steps, the live link and the code link."),
        ("How it's built.", "The stack, the database and the tests (76 unit + 50 browser)."),
        ("Honest limits.", "A student demo with fictional data; not a real pharmacy system."),
    ]),
    ("2-Source-Code", "Source code guide", "How the code is organized", [
        ("Layers.", "Pages → actions → domain rules → database, each in its own folder."),
        ("Naming and comments.", "Our rules for names, comments and small, single-job functions."),
        ("Feature map.", "Every feature mapped to its file, so we can open it during questions."),
    ]),
    ("3-Libraries-and-Templates", "Libraries & templates", "What we used, and why", [
        ("Every library.", "Next.js, React, Supabase, Zod, Tailwind, Playwright and more."),
        ("Why we chose it.", "One line of reasoning for each."),
        ("What we wrote ourselves.", "The business rules, database rules, charts and help assistant."),
    ]),
    ("4-Attribution", "Attribution", "Credit for everything we didn't make", [
        ("Goodson facts.", "Where each fact about the store came from."),
        ("Images and effects.", "Photo licenses, AI-made product shots and visual effects."),
        ("Health sources.", "The public sources behind the symptom check."),
        ("Development help.", "Tools and assistance we used while building."),
    ]),
]
for f, name, sub, items in DOC_DETAIL:
    s = new()
    box(s, 0, 0, W, Inches(0.16), fill=NAVY)
    kicker(s, "Documentation")
    title(s, name)
    text(s, Inches(0.7), Inches(1.65), Inches(6), Inches(0.4), sub, size=17, color=MUTED)
    bullets(s, Inches(0.7), Inches(2.45), Inches(6.4), items, size=17, gap=14)
    picture(s, DOCS / f"{f}.png", Inches(8.1), Inches(0.75), h=Inches(6.05))
    footer(s, N[0])
    notes(s, f"Documentation: {name}.")

# ---------- 26. Future & how we built it --------------------------------------
s = new()
box(s, 0, 0, W, Inches(0.16), fill=NAVY)
kicker(s, "If we have time · Looking ahead")
title(s, "What's next, and how we built it")
text(s, Inches(0.7), Inches(1.95), Inches(5.6), Inches(0.4), "WHAT WE'D ADD NEXT", size=13, color=ACTION, bold=True)
bullets(s, Inches(0.7), Inches(2.45), Inches(5.6), [
    ("Real payments", "through a provider like Stripe, so we never store card numbers."),
    ("Text and email reminders", "for doses, refills and pickups."),
    ("An iPhone app", "that reads Apple Health data."),
    ("Family profiles", "to manage a parent's or child's medicine."),
    ("Goodson's own photos", "on every product."),
], size=15, gap=10)
box(s, Inches(6.62), Inches(1.95), Pt(1.5), Inches(4.6), fill=LINE)
text(s, Inches(7.0), Inches(1.95), Inches(5.6), Inches(0.4), "HOW WE BUILT IT", size=13, color=ACTION, bold=True)
steps = [("1  Listen.", "Called Goodson and wrote down what they need."),
         ("2  Plan.", "Sketched every screen and designed the database first."),
         ("3  Build in phases.", "Six phases, from sign-in to reports, each one deployed."),
         ("4  Test every phase.", "Unit tests for the rules, browser tests for the clicks."),
         ("5  Polish.", "Accessibility scan, Spanish, phone layouts, documentation.")]
bullets(s, Inches(7.0), Inches(2.45), Inches(5.6), steps, size=15, gap=10)
text(s, Inches(7.0), Inches(6.2), Inches(5.6), Inches(0.4), "TypeScript · Next.js · React · Supabase Postgres · Vercel", size=12, color=MUTED)
footer(s, N[0])
notes(s, "Future features and our process.")

prs.save(OUT)
print(OUT, N[0], "slides")
