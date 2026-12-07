// Builds "Your website, explained" (HTML → PDF with Chromium).
// Usage: node presentation/tools/guide.mjs <workDir with jpg/ and dims.txt> <out.pdf>
import { chromium } from "@playwright/test";
import fs from "node:fs";

const D = process.argv[2];
const OUT = process.argv[3];
const dims = Object.fromEntries(
  fs.readFileSync(`${D}/dims.txt`, "utf8").trim().split("\n").map((l) => {
    const [f, w, h] = l.trim().split(/\s+/);
    return [f.replace(".jpg", ""), { w: +w, h: +h }];
  }),
);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");

// ─── Screen pages: legend items [label, explanation] match the numbered callouts in order.
const S = {
  home: { img: "01-home", legend: [
    ["Logo", "Goes back to the home page from anywhere."],
    ["EN / ES", "Switches every customer screen between English and Spanish. The choice is remembered."],
    ["Accessibility", "Opens the display settings (next page)."],
    ["Sign in", "Opens the sign-in page. When you're signed in it becomes **Sign out**."],
    ["Menu (☰)", "Opens the full-screen menu with the page links (Home, Shop, About, Help, and your role's pages). On very wide screens the links show in the header instead."],
    ["Create an account", "New customers register here. Every new account is a customer; only the owner can give other roles."],
  ]},
  a11y: { img: "02-accessibility-menu", legend: [
    ["Larger text", "Makes all text about 20% bigger. Built for older customers."],
    ["High contrast", "Darker text and lines, underlined links."],
    ["Reduce motion", "Turns off animations, the moving hero effect and the velour button's puff."],
    ["Big cursor", "A large pointer with a name tag that says what it's over (next pages). Mouse and trackpad only."],
  ]},
  phoneMenu: { img: "08-phone-menu", legend: [
    ["Page links", "Every page for your role. The current page is marked for screen readers."],
    ["EN / ES", "The language switch, also in here on small screens."],
    ["Sign out", "Or **Sign in** when you're signed out."],
    ["Close (✕)", "Closes the menu. **Escape** closes it too, and so does opening any page."],
  ], note: "Fixed after testing: the menu used to be see-through below the header, because the header's blur effect trapped it inside the header's box. It now opens over the whole screen." },
  cursor: { figs: [{ img: "09-big-cursor", legend: [], caption: "**Big cursor**: the arrow's tip sits exactly under the real pointer, so clicks land where you point. The blue tag follows with a little spring and names the button or link underneath, using the same name a screen reader would read. Reduce Motion turns the spring off; touch screens don't show it." }] },
  help: { img: "06-help-assistant", legend: [
    ["Question box", "Type a question in your own words, in English or Spanish, and press Enter or **Ask**."],
    ["The answer", "The assistant matches your words to the help library and answers in plain language. It never gives medical advice."],
    ["Go there", "Jumps straight to the page that does what you asked about."],
  ], note: "This is the rubric's \"intelligent feature such as an interactive Q&A\". It runs in the browser using `answerQuestion()` in `src/lib/domain/help.ts`; nothing is sent to an AI service." },
  login: { img: "07-login", legend: [
    ["Sign in with passkey", "Touch ID on a Mac (or Face ID on a phone). The fastest way to switch between demo accounts."],
    ["Email", "For password sign-in."],
    ["Sign in with password", "The fallback when no passkey is set up on this device."],
    ["Recover your account", "Sends a one-time sign-in link by email if someone is locked out."],
  ]},
  account: { img: "10-account", legend: [
    ["Cart", "The badge shows how many items are in the cart."],
    ["Shop essentials", "Goes to the shop."],
    ["Refill a prescription", "Shows how many prescriptions can be refilled right now."],
    ["Your orders", "Order history and tracking."],
    ["Symptom check", "Starts the guided health check."],
    ["Doctor requests", "Follow requests sent to the doctor."],
    ["Security", "Add or remove passkeys (Touch ID)."],
  ]},
  shop: { img: "03-shop", legend: [
    ["Search", "Searches product names and ingredients."],
    ["Categories", "Filters to one category. **Prescriptions** shows Rx items, which stay locked until a doctor approves them."],
    ["Sort", "Featured, price low to high or high to low, or name."],
    ["Product card", "Click to open the product page."],
    ["Stock badge", "Live stock from the database: \"Only 3 left\", \"Sold out\", and so on."],
  ]},
  product: { img: "11-product", legend: [
    ["Price", "Comes from the database. The server always uses this price, never one sent by the browser."],
    ["Quantity", "Use − / +; you can't pick more than what's in stock."],
    ["Add to cart", "Adds it and shows \"Added to your cart.\""],
  ]},
  blocks: { figs: [
    { img: "12-allergy-block", legend: [["Blocked for your safety", "Margaret is allergic to aspirin, so aspirin products can't go in her cart. The database checks this again at checkout."]] },
    { img: "13-rx-locked", legend: [["Prescription locked", "Rx items can only be bought after the doctor approves them for **this** customer."]] },
  ]},
  cart: { img: "14-cart", legend: [
    ["Quantity", "Type a new amount…"],
    ["Update", "…then press Update. Asking for more than the stock shows \"Only N of …\"."],
    ["Remove", "Takes the item out of the cart."],
    ["Order summary", "Subtotal, 7% tax on non-prescription items only, and the delivery fee (free over $35)."],
    ["Go to checkout", "Next step. It's blocked if the cart is over the spending limit."],
    ["Spending limit", "Optional budget. Checkout is blocked if the cart goes over it (the topic mentions budget constraints)."],
  ]},
  checkout: { figs: [
    { img: "15-checkout", legend: [
      ["Pickup", "Pick up at 116 W. Maple St. You must choose a time."],
      ["Delivery", "Only ZIP codes 30040, 30041 and 30028 (Cumming area)."],
      ["Pickup time", "Open slots for the next few days. Full or past slots are greyed out. Closed Sundays."],
      ["Place order", "The velour button puffs up under the pointer. It's decoration: pressing it submits the same checked form. Payment is simulated."],
    ]},
    { img: "16-checkout-error", legend: [["Error message", "Input validation: pressing Place order without a time explains exactly what's missing."]] },
  ]},
  placed: { img: "17-order-placed", legend: [
    ["Order number", "Format GD-YYYYMMDD-####, made by the database."],
    ["Order status", "Moves forward as the pharmacist works: Received → Being prepared → Ready for pickup (or Out for delivery) → Completed."],
    ["Cancel order", "Only allowed until the pharmacy starts preparing it. Cancelling puts the stock back."],
  ]},
  rx: { img: "18-prescriptions", legend: [
    ["Request refill", "Shown only when a refill is possible. Choose pickup or delivery."],
    ["Expired", "Expired prescriptions can't be refilled; the card says what to do instead."],
    ["No refills left", "Same for prescriptions with 0 refills left."],
  ]},
  health: { img: "19-health", legend: [
    ["Start a symptom check", "Opens the guided check."],
    ["Symptom journal", "A chart of past checks (severity over time), with a hidden table for screen readers."],
    ["Add allergy", "Allergies here power the allergy blocks in the shop and the doctor's review."],
  ]},
  check1: { img: "20-check-step1", legend: [
    ["Symptoms", "Pick one or more."],
    ["Red flags", "\"None of these\", or a red flag like chest pain. Any red flag skips straight to the emergency screen."],
    ["Continue", "Next: how bad it is and how long it's lasted."],
  ]},
  watch: { img: "21-watch-sample", legend: [
    ["Simulated sample", "A website can't read Apple Health, so this shows a clearly labelled **fictional** sample of what a watch could share."],
    ["Import this sample", "Attaches the sample to the check so the doctor sees it."],
  ]},
  result: { img: "22-check-result", legend: [
    ["The result", "One of three: emergency (call 911), \"A clinician should look at this\", or self-care ideas. Severity 7+, 7+ days or 103 °F+ means a clinician."],
    ["Message to the doctor", "A short note for the doctor."],
    ["Send to the doctor", "Creates a consult request in the doctor's inbox."],
  ]},
  emergency: { img: "24-emergency", legend: [
    ["Emergency screen", "Shown for any red flag. The shop is skipped entirely."],
    ["Call 911", "A real phone link (Poison Control is shown for swallowing something)."],
  ]},
  consultsSecurity: { figs: [
    { img: "23-consults", legend: [], caption: "**Doctor requests**: each request shows where it is (Sent → Doctor reviewing → Approved / Not approved), what was sent, and a reply box when the doctor asks a question." },
    { img: "25-security", legend: [["Add passkey with Touch ID", "Registers this device. Only a public key is stored; fingerprints never leave the Mac."]] },
  ]},
  inbox: { img: "30-doctor-inbox", legend: [
    ["Waiting for review", "New and in-review requests, oldest first."],
    ["A request", "Click to open the full review."],
    ["Decision history", "Everything already approved or denied."],
  ]},
  review: { img: "31-doctor-review", legend: [
    ["Watch data", "The simulated sample, if the patient imported one."],
    ["Allergies", "Pulled from the patient's profile. Items that clash are disabled in the list below."],
    ["Decision", "Approve, Deny or **Ask for information**. Every decision needs a note for the patient."],
    ["Prescription item", "Pick the item. Penicillin-class items show \"blocked: allergic to penicillin\" for Margaret."],
    ["Approve", "Creates a prescription for this patient only, which unlocks the item in their shop."],
  ]},
  queue: { img: "40-staff-queue", legend: [
    ["Staff tabs", "Orders, Refills, Inventory."],
    ["Alerts", "Refills waiting and items low or out of stock; click to jump there."],
    ["Status filter", "Open orders by default; or one status."],
    ["Search", "By order number or customer name."],
    ["Open an order", "Goes to the order's detail page."],
  ]},
  staffOrder: { img: "41-staff-order", legend: [
    ["Safety check", "Checks the order against the patient's allergies and medicines (fictional demo tables). Green means clear."],
    ["Next status", "Moves the order one step forward. Steps can't be skipped; the database refuses."],
    ["Send message", "A note the customer sees on their order page."],
  ]},
  inventory: { img: "42-staff-inventory", legend: [
    ["Low-stock alert", "Items at or below their low-stock level."],
    ["Stock", "How many are on the shelf (0–9,999)."],
    ["Price", "In dollars. Changes show in the shop immediately."],
    ["Save", "Saves that row and writes it to the audit log. \"Add a product\" is lower on the page."],
  ]},
  overview: { img: "50-owner-overview", legend: [
    ["Owner tabs", "Overview, Reports, Audit log, Users & roles, Store settings, Usability tests, Presenter guide."],
    ["Date range", "Quick ranges, or pick From / To dates. Impossible ranges are refused with a message."],
    ["Key numbers", "Orders, simulated revenue, average order, approval time. Labelled simulated."],
    ["Charts", "Orders per day, top products, pickup vs delivery. Hover or Tab onto a bar for its value."],
  ]},
  reports: { img: "51-owner-reports", legend: [
    ["Download CSV", "Opens in Excel or Google Sheets."],
    ["Print or save as PDF", "A clean printable version."],
    ["Group by", "Day, week, category or product."],
    ["Update report", "Applies the grouping and the columns you ticked."],
    ["The report", "Totals row at the bottom. Cancelled orders are left out."],
  ], note: "This is the rubric's \"presentable report… allow user to customize and analyze information\": date range + grouping + columns + export." },
  auditUsers: { figs: [
    { img: "52-owner-audit", legend: [["Type filter", "Orders, doctor decisions, refills, inventory, roles, demo resets…"], ["Filter", "Apply the type and search."]] },
    { img: "53-owner-users", legend: [["Role", "Customer, Pharmacy staff, Doctor (simulated) or Owner."], ["Save role", "Takes effect on that person's next page load, and is audited."]] },
  ]},
  settings: { img: "54-owner-settings", legend: [
    ["Tax rate", "Default 7%. Applies to non-prescription items only."],
    ["Delivery fee", "And, next to it, the free-delivery threshold."],
    ["Save settings", "Checked for sensible values; the cart uses the new numbers right away."],
  ]},
  usability: { img: "55-owner-usability", legend: [
    ["Participant code", "A code like P01, never a name."],
    ["Consent", "Must be ticked or the session isn't saved."],
    ["Record session", "Adds it to the comparison table. This starts empty; only real sessions go in."],
  ]},
  presenter: { img: "56-owner-presenter", legend: [
    ["The 7 minutes", "When each part of the talk should start, so you finish by 6:50."],
    ["Reset demo data", "Type RESET and press the button. Restores every demo account, order and stock level in a few seconds."],
    ["Main demonstration", "The 13-step script, with a start time on each step; two are marked optional."],
    ["Alternative demonstrations", "Short failure demos for questions: denied consult, allergy block, out of stock, emergency, invalid refill, bad input, budget limit."],
  ]},
  about: { figs: [
    { img: "04-about", legend: [], caption: "**About Goodson**: the store's story since 1959, its motto, and the 2024 fire and reopening, all from public reporting (credited in the attribution document)." },
    { img: "05-about-timeline", legend: [], caption: "**Milestones**: the heritage timeline, also in Spanish." },
  ]},
};

function figure(f, count) {
  const d = dims[f.img];
  const ratio = d.h / d.w;
  const side = count > 1 || ratio > 1.0;
  const maxH = count > 1 ? 3.95 : ratio > 1.0 ? 8.1 : 6.1;
  const legend = f.legend.length
    ? `<ol class="legend">${f.legend.map(([t, e], i) => `<li><span class="n">${i + 1}</span><div><b>${esc(t)}</b><p>${md(e)}</p></div></li>`).join("")}</ol>`
    : f.caption ? `<p class="caption">${md(f.caption)}</p>` : "";
  return `<figure class="${side ? (count > 1 ? "side pair" : "side") : "stack"}"><div class="shot"><img src="jpg/${f.img}.jpg" style="max-height:${maxH}in"></div>${legend}</figure>`;
}

function screenPage({ kicker, title, url, intro, key }) {
  const s = S[key];
  const figs = s.figs ?? [{ img: s.img, legend: s.legend }];
  return `<section class="page screen">
    <header class="ph"><p class="kicker">${esc(kicker)}</p><h2>${esc(title)}</h2>${url ? `<span class="url">${esc(url)}</span>` : ""}</header>
    ${intro ? `<p class="intro">${md(intro)}</p>` : ""}
    ${figs.map((f) => figure(f, figs.length)).join("")}
    ${s.note ? `<p class="note">${md(s.note)}</p>` : ""}
  </section>`;
}

function divider(num, title, body, roleLine) {
  return `<section class="page divider"><p class="dnum">${num}</p><h1>${esc(title)}</h1><p class="dbody">${md(body)}</p>${roleLine ? `<p class="drole">${md(roleLine)}</p>` : ""}</section>`;
}

const pages = [];

pages.push(`<section class="page cover">
  <div class="cover-top"><span class="mark">G<sup>+</sup></span><span>Goodson Drug Co. · Digital Pharmacy Ordering Platform</span></div>
  <svg class="cover-word" viewBox="0 0 640 150" aria-label="Goodson"><text x="0" y="122" font-family="Fraunces" font-weight="600" font-size="150" letter-spacing="-3" fill="#A9D2EE">Goodson</text></svg>
  <h1>Your website, explained</h1>
  <p class="cover-sub">A guided tour of everything we built: where each page is, what every important button does, how the pieces fit together, and how to present it in 7 minutes.</p>
  <div class="cover-meta"><span>FBLA Introduction to Programming · 2026–27</span><span>Live: goodson-ordering.vercel.app</span><span>Student project · all data fictional</span></div>
</section>`);

pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Contents</p><h2>What's inside</h2></header>
  <ol class="toc">
    <li><b>The big picture</b><span>What the site does, the one big idea, and how it's built</span></li>
    <li><b>Getting in</b><span>Addresses, demo accounts, passkeys, resetting the demo</span></li>
    <li><b>On every page</b><span>Header, menu, language, accessibility (incl. big cursor), help assistant, sign-in</span></li>
    <li><b>Customer</b><span>Shop, cart, checkout, orders, refills, symptom check, doctor requests</span></li>
    <li><b>Doctor</b><span>Consult inbox and the review screen</span></li>
    <li><b>Pharmacy staff</b><span>Order queue, order detail, inventory</span></li>
    <li><b>Owner</b><span>Analytics, reports, audit log, roles, settings, usability, presenter guide</span></li>
    <li><b>Presenting in 7 minutes</b><span>The time plan and the 13-step demo, with start times</span></li>
    <li><b>Under the hood</b><span>Where the code lives, how it stays safe, and what to do if something breaks</span></li>
  </ol>
  <div class="howto"><b>How to read the screenshots</b><p>Every screenshot is from the real site. The <span class="dot">1</span> amber numbers match the list next to each picture.</p></div>
</section>`);

pages.push(divider("01", "The big picture", "Goodson Drug Co. has served downtown Cumming since 1959. This website lets its customers do online what they'd normally do at the counter or on the phone, while keeping the pharmacist, and a doctor, in the loop."));

pages.push(`<section class="page">
  <header class="ph"><p class="kicker">The big picture</p><h2>Four kinds of users, one store</h2></header>
  <div class="roles">
    <div class="role"><h3>Customer</h3><p>Shops, checks out for pickup or delivery, tracks orders, refills prescriptions, runs a symptom check and asks a doctor for a prescription.</p><span>Margaret Ellis · Daniel Ortiz</span></div>
    <div class="role"><h3>Pharmacy staff</h3><p>Works the order queue, runs the safety check, moves orders to "Ready for pickup", handles refills and manages stock.</p><span>Dana Whitfield, PharmD</span></div>
    <div class="role"><h3>Doctor (simulated)</h3><p>Reviews consult requests with the patient's symptoms, watch sample, allergies and medicines. Approves, denies or asks a question.</p><span>Dr. Priya Raman</span></div>
    <div class="role"><h3>Owner</h3><p>Sees the business: analytics, custom reports, the audit log, user roles, store settings, usability testing and the presenter guide.</p><span>Lee Hartwell</span></div>
  </div>
  <h3 class="sub">The one big idea</h3>
  <p class="lead">Prescription items stay <b>locked</b> until a doctor approves them for that exact customer. The lock isn't just a hidden button: the database itself checks it again at checkout.</p>
  <div class="flow">
    ${["Customer runs a symptom check", "Result: a clinician should look", "Request goes to the doctor", "Doctor approves → prescription", "Item unlocks for that customer", "Checkout (pickup or delivery)", "Pharmacist prepares → Ready"].map((t, i) => `<div class="step"><span>${i + 1}</span>${t}</div>`).join("")}
  </div>
  <p class="small">Safety stops along the way: red-flag symptoms go to an emergency screen, allergy clashes are blocked, stock can never go below zero, and every important action is written to the audit log.</p>
</section>`);

pages.push(`<section class="page">
  <header class="ph"><p class="kicker">The big picture</p><h2>How it's put together</h2></header>
  <div class="arch">
    <div class="box"><b>Your browser</b><span>The pages you see, built with Next.js + React + TypeScript, styled with Tailwind.</span></div>
    <div class="arrow">⇄</div>
    <div class="box"><b>Vercel</b><span>Hosts the website. Runs the server code: role checks, form validation, actions.</span></div>
    <div class="arrow">⇄</div>
    <div class="box"><b>Supabase</b><span>Postgres database (products, orders, prescriptions…) and sign-in, including passkeys.</span></div>
  </div>
  <p class="small center">GitHub stores the code. Every push to <code>main</code> makes Vercel rebuild and publish the live site automatically.</p>
  <h3 class="sub">Three layers keep data safe</h3>
  <div class="layers">
    <div><span>1</span><b>Server code checks your role</b><p><code>requireRole()</code> runs before every protected page and action. A customer who types <code>/staff</code> is sent away.</p></div>
    <div><span>2</span><b>The database checks who's asking</b><p>Row Level Security: each customer can only read their own orders, prescriptions and health notes, even with direct database access.</p></div>
    <div><span>3</span><b>Big changes happen in one step</b><p>Checkout is one database function (<code>place_order</code>) that locks stock, checks the prescription, allergies and pickup slot, and either does everything or nothing.</p></div>
  </div>
  <h3 class="sub">Words you'll hear</h3>
  <table class="terms">
    <tr><td>Passkey</td><td>A sign-in that uses Touch ID instead of a password. The site stores only a public key.</td></tr>
    <tr><td>Server action</td><td>Code that runs on the server when you submit a form (for example <code>placeOrderAction</code>).</td></tr>
    <tr><td>Migration</td><td>A SQL file that builds or changes the database (<code>supabase/migrations</code>).</td></tr>
    <tr><td>Audit log</td><td>An insert-only list of who did what and when.</td></tr>
    <tr><td>Triage</td><td>The rules that turn symptom answers into a next step (<code>triageSymptoms</code>).</td></tr>
  </table>
</section>`);

pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Getting in</p><h2>Addresses, accounts and the reset button</h2></header>
  <div class="two">
    <div class="card"><h3>Live site</h3><p class="big">goodson-ordering.vercel.app</p><p>Uses the hosted Supabase database. Needs internet.</p></div>
    <div class="card"><h3>On your laptop (offline)</h3><p class="big">localhost:3000</p><p>Start Docker → <code>npx supabase start</code> → <code>npm run build &amp;&amp; npm start</code>. Works with no Wi-Fi.</p></div>
  </div>
  <h3 class="sub">Demo accounts</h3>
  <table class="terms acc">
    <tr><th>Role</th><th>Email</th><th>Who</th></tr>
    <tr><td>Customer</td><td><code>margaret@goodson-demo.example</code></td><td>Margaret Ellis, 68. Allergic to aspirin and penicillin. Main demo customer.</td></tr>
    <tr><td>Customer</td><td><code>daniel@goodson-demo.example</code></td><td>Daniel Ortiz. Has a pending consult (the deny demo).</td></tr>
    <tr><td>Pharmacy staff</td><td><code>pharmacist@goodson-demo.example</code></td><td>Dana Whitfield, PharmD</td></tr>
    <tr><td>Doctor</td><td><code>doctor@goodson-demo.example</code></td><td>Dr. Priya Raman (simulated prescriber)</td></tr>
    <tr><td>Owner</td><td><code>owner@goodson-demo.example</code></td><td>Lee Hartwell</td></tr>
  </table>
  <p class="small">All five share one password, kept in <code>DEMO_USER_PASSWORD</code> in your <code>.env.local</code> file. It's deliberately not printed here, so this PDF is safe to share.</p>
  <div class="two">
    <div class="card"><h3>Touch ID passkeys</h3><p>Sign in with the password once, then <b>My account → Security → Add passkey with Touch ID</b>. After that, <b>Sign in with passkey</b> lets you pick any saved account. Passkeys belong to one address, so add them on the address you'll present from.</p></div>
    <div class="card"><h3>Reset before every run</h3><p>Sign in as the owner → <b>Presenter guide</b> → type <code>RESET</code> → <b>Reset demo data</b>. Everything goes back to the starting state: orders, stock, consults, prescriptions.</p></div>
  </div>
</section>`);

pages.push(divider("02", "On every page", "The header, the menu, the language switch, the accessibility settings and the help assistant work the same everywhere."));
pages.push(screenPage({ kicker: "On every page", title: "Header and home page", url: "/", intro: "The thin dark strip at the very top labels the site as a student demo on every page.", key: "home" }));
pages.push(screenPage({ kicker: "On every page", title: "The menu on a phone", url: "☰ in the header", key: "phoneMenu" }));
pages.push(screenPage({ kicker: "On every page", title: "Accessibility settings", url: "Header → accessibility icon", intro: "Each switch takes effect immediately and is remembered on this device.", key: "a11y" }));
pages.push(screenPage({ kicker: "On every page", title: "Big cursor", url: "Accessibility → Big cursor", key: "cursor" }));
pages.push(screenPage({ kicker: "On every page", title: "Help assistant", url: "/help", intro: "Also reachable from the footer and the menu. Below the assistant is a list of common questions that open and close.", key: "help" }));
pages.push(screenPage({ kicker: "On every page", title: "Signing in", url: "/login", key: "login" }));

pages.push(divider("03", "Customer", "Everything a customer can do, in the order they'd usually do it.", "Signed in as **Margaret Ellis** in these screenshots."));
pages.push(screenPage({ kicker: "Customer", title: "Account home", url: "/account", intro: "Where customers land after signing in. Each tile is a shortcut.", key: "account" }));
pages.push(screenPage({ kicker: "Customer", title: "Shop", url: "/shop", key: "shop" }));
pages.push(screenPage({ kicker: "Customer", title: "Product page", url: "/shop/[product]", key: "product" }));
pages.push(screenPage({ kicker: "Customer", title: "When an item can't be bought", url: "Product pages", intro: "Two kinds of locks, each with a plain reason.", key: "blocks" }));
pages.push(screenPage({ kicker: "Customer", title: "Cart", url: "/cart", key: "cart" }));
pages.push(screenPage({ kicker: "Customer", title: "Checkout", url: "/checkout", key: "checkout" }));
pages.push(screenPage({ kicker: "Customer", title: "Order placed and tracking", url: "/account/orders/[id]", intro: "Right after checkout, and any time from **Your orders**.", key: "placed" }));
pages.push(screenPage({ kicker: "Customer", title: "Prescriptions and refills", url: "/account/prescriptions", key: "rx" }));
pages.push(screenPage({ kicker: "Customer", title: "Health notes", url: "/account/health", key: "health" }));
pages.push(screenPage({ kicker: "Customer · symptom check", title: "Step 1: symptoms and red flags", url: "/account/health/check", key: "check1" }));
pages.push(screenPage({ kicker: "Customer · symptom check", title: "Apple Watch sample (optional)", url: "Symptom check, step 3", key: "watch" }));
pages.push(screenPage({ kicker: "Customer · symptom check", title: "The result", url: "Symptom check, last step", key: "result" }));
pages.push(screenPage({ kicker: "Customer · symptom check", title: "If it's an emergency", url: "Any red-flag answer", key: "emergency" }));
pages.push(screenPage({ kicker: "Customer", title: "Doctor requests and security", url: "/account/consults · /account/security", key: "consultsSecurity" }));

pages.push(divider("04", "Doctor", "The doctor is a simulated prescriber account. In a real pharmacy only a licensed clinician could make these decisions, and the screen says so."));
pages.push(screenPage({ kicker: "Doctor", title: "Consult inbox", url: "/doctor", key: "inbox" }));
pages.push(screenPage({ kicker: "Doctor", title: "Reviewing a request", url: "/doctor/consults/[id]", key: "review" }));

pages.push(divider("05", "Pharmacy staff", "The pharmacist's tools: every order, every refill and every product, with a safety check on each order."));
pages.push(screenPage({ kicker: "Pharmacy staff", title: "Order queue", url: "/staff", key: "queue" }));
pages.push(screenPage({ kicker: "Pharmacy staff", title: "Working an order", url: "/staff/orders/[id]", key: "staffOrder" }));
pages.push(screenPage({ kicker: "Pharmacy staff", title: "Inventory", url: "/staff/inventory", key: "inventory" }));

pages.push(divider("06", "Owner", "The business view. The owner can also open every staff and doctor page to look, but can't approve prescriptions."));
pages.push(screenPage({ kicker: "Owner", title: "Business overview", url: "/owner", key: "overview" }));
pages.push(screenPage({ kicker: "Owner", title: "Reports", url: "/owner/reports", key: "reports" }));
pages.push(screenPage({ kicker: "Owner", title: "Audit log and user roles", url: "/owner/audit · /owner/users", key: "auditUsers" }));
pages.push(screenPage({ kicker: "Owner", title: "Store settings", url: "/owner/settings", key: "settings" }));
pages.push(screenPage({ kicker: "Owner", title: "Usability tests", url: "/owner/usability", key: "usability" }));
pages.push(screenPage({ kicker: "Owner", title: "Presenter guide", url: "/owner/demo", key: "presenter" }));
pages.push(screenPage({ kicker: "Public pages", title: "About Goodson", url: "/about", key: "about" }));

pages.push(divider("07", "Presenting in 7 minutes", "FBLA gives you 7 minutes to present (with a one-minute warning), then 3 minutes of questions. The plan below finishes at 6:50, with 10 seconds to spare."));

const plan = [
  ["0:00", "1 · Cover", "Hook: since 1959, “We Serve to Serve Again.” Your names."],
  ["0:20", "2 · Problem", "One line per card: customers, pharmacists, the owner."],
  ["0:35", "3 · Four users", "Read the big idea out loud."],
  ["0:50", "4 · Live demo", "Three minutes on the website (next page)."],
  ["3:50", "5 · User experience", "Help assistant, navigation, Accessibility menu."],
  ["4:10", "6 · Input validation", "Format and meaning, checked in three places."],
  ["4:25", "7 · Prescription lock", "Database re-checks; last item, two buyers."],
  ["4:45", "8 · Reports", "Dates, grouping, columns, CSV and print."],
  ["5:05", "9 · Data storage", "15 seconds: tables, lists, whole cents."],
  ["5:20", "10 · Code quality", "Layers, then calculateOrderTotals."],
  ["5:45", "11 · Testing", "The four numbers."],
  ["6:00", "12 · Documentation", "The four required documents."],
  ["6:20", "13 · Limits", "Limits, what's next, one lesson."],
  ["6:40", "14 · Close", "Motto line, thank you. Done by 6:50."],
];
pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Presenting</p><h2>The 7-minute plan</h2></header>
  <p class="intro">Start a timer when you begin. Each time is when that slide should <b>start</b>. The deck's speaker notes and the in-app Presenter guide use the same times.</p>
  <table class="terms plan">
    <tr><th>Clock</th><th>Slide</th><th>What to say or show</th></tr>
    ${plan.map(([t, s, w]) => `<tr><td class="t">${t}</td><td>${esc(s)}</td><td>${esc(w)}</td></tr>`).join("")}
  </table>
  <div class="howto"><b>If you're behind</b><p>At 2:00 in the demo, skip step 2 (shop search) and step 13 (owner view). At 5:05, skip slide 9. Keep the emergency screen and other alternative demos for questions. Slide 15 (the rating-sheet map) is a backup for questions only.</p></div>
</section>`);

const steps = [
  ["0:50", "Margaret", "Sign in with a passkey (Touch ID).", false],
  ["1:00", "Margaret", "Shop: search \"cough\", open a product.", true],
  ["1:10", "Margaret", "Health → Start a symptom check: Cough, \"None of these\", severity 8.", false],
  ["1:30", "Margaret", "Watch step: Preview sample data → Import this sample (point out \"Simulated\").", false],
  ["1:45", "Margaret", "Result \"A clinician should look at this\" → Send to the doctor.", false],
  ["2:00", "Doctor", "Open Margaret's request in the inbox.", false],
  ["2:15", "Doctor", "Show amoxicillin greyed out (penicillin allergy). Approve Benzonatate with directions.", false],
  ["2:40", "Margaret", "Doctor requests → Go to the prescription item (now unlocked).", false],
  ["2:55", "Margaret", "Add to cart → Checkout → choose a pickup time → Place order (the velour button).", false],
  ["3:15", "Pharmacist", "The order is at the top of the queue.", false],
  ["3:25", "Pharmacist", "Mark \"Being prepared\", then \"Ready for pickup\" (safety check is green).", false],
  ["3:40", "Margaret", "The order says Ready for pickup, with the pharmacist's name.", false],
  ["3:45", "Owner", "Overview: the new order in today's chart; Audit log shows every step.", true],
];
pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Presenting</p><h2>The live demo: 13 steps, 3 minutes</h2></header>
  <p class="intro">The same steps as the in-app Presenter guide. Reset the demo first. The backup videos follow this order too (2:32 in all).</p>
  <ol class="steps">${steps.map(([t, who, s, opt], i) => `<li><span class="n">${i + 1}</span><span class="t">${t}</span><span class="who ${who.toLowerCase()}">${who}</span><p>${esc(s)}${opt ? ' <em class="opt">optional</em>' : ""}</p></li>`).join("")}</ol>
  <div class="howto"><b>Quick failure demos (for questions)</b><p>Emergency screen (any red flag) · Allergy block (Margaret + aspirin) · Out of stock (Loratadine) · Expired refill (Atorvastatin) · Denied consult (Daniel) · Over budget (set a $5 spending limit).</p></div>
</section>`);

pages.push(divider("08", "Under the hood", "Where things live in the code, so you can answer \"show us the code for that\"."));
pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Under the hood</p><h2>Where the code lives</h2></header>
  <table class="terms code">
    <tr><th>Folder</th><th>What's in it</th><th>Good examples to show</th></tr>
    <tr><td><code>src/app/</code></td><td>One folder per page (the URL matches the folder)</td><td><code>app/checkout/page.tsx</code></td></tr>
    <tr><td><code>src/components/</code></td><td>Reusable pieces of screen: buttons, cards, the cart row, charts</td><td><code>components/ui/button.tsx</code></td></tr>
    <tr><td><code>src/lib/domain/</code></td><td>Pure business rules with no database, all unit-tested</td><td><code>pricing.ts</code> → <code>calculateOrderTotals</code>, <code>triage.ts</code> → <code>triageSymptoms</code></td></tr>
    <tr><td><code>src/lib/validation/</code></td><td>Input checks (Zod) for formats and sensible values</td><td><code>auth.ts</code> → <code>registerSchema</code></td></tr>
    <tr><td><code>src/lib/actions/</code></td><td>Server actions: role check → validate → database</td><td><code>orders.ts</code> → <code>placeOrderAction</code></td></tr>
    <tr><td><code>src/lib/data/</code></td><td>Database reads for each area</td><td><code>catalog.ts</code> → <code>listProducts</code></td></tr>
    <tr><td><code>src/lib/i18n/</code></td><td>Every English and Spanish word on the site</td><td><code>en.ts</code>, <code>es.ts</code></td></tr>
    <tr><td><code>supabase/migrations/</code></td><td>Database tables, security rules and functions (SQL)</td><td><code>place_order</code>, <code>doctor_decide_consult</code></td></tr>
    <tr><td><code>tests/</code></td><td>76 unit tests and 50 browser/database tests</td><td><code>e2e/workflow.spec.ts</code> (the full demo)</td></tr>
    <tr><td><code>docs/</code></td><td>User guide, presentation notes, testing log, feature map</td><td><code>feature-map.md</code></td></tr>
  </table>
  <h3 class="sub">Input validation on two levels (rubric: 5 points)</h3>
  <div class="two">
    <div class="card"><h3>Syntax: is it the right format?</h3><p>Email shape, phone format, whole-number quantities, real dates (no Feb 30), text length limits. Zod schemas in <code>src/lib/validation/</code>.</p></div>
    <div class="card"><h3>Meaning: does it make sense?</h3><p>Birth date not in the future, enough stock, ZIP in the delivery area, prescription active and for this patient, no allergy clash, under the spending limit. Checked on the server and again in the database.</p></div>
  </div>
</section>`);

pages.push(`<section class="page">
  <header class="ph"><p class="kicker">Under the hood</p><h2>If something goes wrong</h2></header>
  <table class="terms">
    <tr><th>What you see</th><th>What to do</th></tr>
    <tr><td>Demo data looks messy or an order is already "Ready"</td><td>Owner → Presenter guide → Reset demo data.</td></tr>
    <tr><td>"Sign in with passkey" shows no accounts</td><td>Passkeys belong to one address. Add them again on the address you're using (live site or localhost).</td></tr>
    <tr><td>Live site won't load (no Wi-Fi)</td><td>Run it locally: Docker → <code>npx supabase start</code> → <code>npm run build &amp;&amp; npm start</code> → localhost:3000.</td></tr>
    <tr><td>Local site says it can't reach the database</td><td>Docker Desktop isn't running (it stops when the Mac sleeps), or Supabase isn't started. Start both, then reload.</td></tr>
    <tr><td>Pages feel slow the first time locally</td><td>You're on <code>npm run dev</code>. Use the production build (<code>npm run build &amp;&amp; npm start</code>) for presenting.</td></tr>
    <tr><td>A button seems to do nothing</td><td>Look for a red message under the field; every form explains what's wrong. If not, reload and try again.</td></tr>
    <tr><td>Running out of time</td><td>Skip demo steps 2 and 13 and slide 9; finish by 6:50.</td></tr>
    <tr><td>Something breaks mid-presentation</td><td>Play that step's backup video, then reset and continue.</td></tr>
  </table>
  <h3 class="sub">Honest limits (say these if asked)</h3>
  <ul class="limits">
    <li>All people, prescriptions, products and prices are fictional. Not HIPAA compliant. No controlled substances.</li>
    <li>Payment is simulated; no card details are collected.</li>
    <li>The doctor is simulated. Triage and interaction rules are simplified demo logic, not medical advice.</li>
    <li>A website can't read Apple Health, so the watch step uses a labelled sample. A native iPhone app could do it for real.</li>
    <li>If a doctor never answers, the request waits; it's never approved by default. Reminders are future work.</li>
  </ul>
</section>`);

const css = `
@page { size: Letter; margin: 0.55in 0.6in 0.6in; @bottom-right { content: counter(page); font: 600 8.5pt Inter, sans-serif; color: #5B6B7F; } @bottom-left { content: "Goodson Drug Co. · Your website, explained"; font: 500 8.5pt Inter, sans-serif; color: #8A99AB; } }
@page :first { margin: 0; @bottom-right { content: none } @bottom-left { content: none } }
@page divider { margin: 0; @bottom-right { content: none } @bottom-left { content: none } }
:root { --ink:#18324B; --navy:#0E2235; --action:#1F6FA8; --sky50:#F1F8FC; --sky100:#D9EEFB; --sky300:#A9D8F5; --line:#E5EDF3; --muted:#5B6B7F; --amber:#C77A16; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin:0; font: 400 10.5pt/1.5 Inter, system-ui, sans-serif; color: var(--ink); }
code { font: 500 8.8pt/1.3 "JetBrains Mono", ui-monospace, monospace; background: var(--sky50); border: 1px solid var(--line); border-radius: 4px; padding: 0 3px; color: #12456E; }
.page { break-after: page; position: relative; }
.page:last-child { break-after: auto; }
h1,h2,h3 { margin:0; letter-spacing:-0.01em; }
.ph { border-bottom: 1px solid var(--line); padding-bottom: 10px; margin-bottom: 14px; display:flex; flex-wrap:wrap; align-items:flex-end; gap: 4px 14px; }
.ph .kicker { width:100%; margin:0; font: 600 8.5pt Inter; letter-spacing: .08em; text-transform: uppercase; color: var(--action); }
.ph h2 { font: 650 20pt/1.15 Inter; flex: 1; }
.url { font: 500 8.5pt "JetBrains Mono", monospace; color: var(--action); background: var(--sky50); border:1px solid var(--sky100); border-radius: 999px; padding: 3px 10px; }
.intro { margin: 0 0 12px; color: #33475C; }
.note { margin: 12px 0 0; padding: 10px 12px; background: var(--sky50); border-left: 3px solid var(--action); border-radius: 6px; font-size: 9.5pt; }
figure { margin: 0 0 14px; }
figure.stack .shot { text-align:center; }
figure.side { display: grid; grid-template-columns: 1fr 2.35in; gap: 16px; align-items: start; }
figure.side.pair { grid-template-columns: 1fr 2.05in; }
.shot img { display:block; margin: 0 auto; max-width: 100%; width: auto; border-radius: 10px; border: 1px solid #D3E2EE; box-shadow: 0 6px 18px rgba(24,50,75,.10); }
.legend { list-style:none; margin: 12px 0 0; padding:0; display:grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
figure.side .legend { grid-template-columns: 1fr; margin-top: 0; }
.legend li { display:flex; gap: 9px; align-items:flex-start; break-inside: avoid; }
.legend .n, .dot { flex: none; width: 20px; height: 20px; border-radius: 50%; background: var(--amber); color:#fff; font: 700 9pt/20px Inter; text-align:center; display:inline-block; }
.dot { width:16px; height:16px; font-size:8pt; line-height:16px; vertical-align: 1px; }
.legend b { font: 650 9.8pt Inter; }
.legend p { margin: 1px 0 0; font-size: 9.2pt; line-height: 1.42; color: #3A4E63; }
.caption { margin: 12px 0 0; font-size: 9.6pt; color:#3A4E63; }
.cover { height: 11in; background: radial-gradient(120% 80% at 80% 0%, #17406A 0%, var(--navy) 55%); color: #fff; padding: 0.8in 0.75in; display:flex; flex-direction:column; overflow:hidden; }
.cover-top { display:flex; align-items:center; gap: 12px; font: 500 10pt Inter; color: #BFD9EC; }
.mark { width: 38px; height: 38px; border-radius: 10px; background: var(--sky100); color: var(--ink); font: 600 20pt/38px Fraunces, serif; text-align:center; border: 1px solid var(--sky300); }
.mark sup { color: var(--action); font: 700 11pt Inter; }
.cover-word { display:block; width: 5.9in; margin-top: 1.3in; overflow: visible; }
.cover h1 { margin-top: 0.45in; font: 650 34pt/1.1 Inter; }
.cover-sub { max-width: 5.6in; font: 400 13pt/1.5 Inter; color: #C9DDEC; margin-top: 14px; }
.cover-meta { margin-top:auto; display:flex; flex-direction:column; gap: 4px; font: 500 9.5pt Inter; color: #9FC3DD; border-top: 1px solid rgba(169,216,245,.25); padding-top: 16px; }
.divider { page: divider; height: 11in; background: var(--sky50); padding: 3.2in 0.9in 0; border-left: 14px solid var(--action); }
.dnum { font: 600 13pt Inter; color: var(--action); letter-spacing:.1em; margin:0 0 10px; }
.divider h1 { font: 600 46pt/1.05 Fraunces, serif; color: var(--ink); }
.dbody { font: 400 14pt/1.55 Inter; color: #33475C; max-width: 5.8in; margin-top: 18px; }
.drole { margin-top: 24px; display:inline-block; background:#fff; border:1px solid var(--sky100); border-radius:999px; padding: 6px 14px; font-size: 10pt; }
.toc { list-style:none; counter-reset: t; padding:0; margin: 6px 0 22px; }
.toc li { counter-increment: t; display:grid; grid-template-columns: 40px 1fr; padding: 11px 0; border-bottom: 1px solid var(--line); }
.toc li::before { content: counter(t, decimal-leading-zero); font: 600 11pt Inter; color: var(--action); grid-row: span 2; }
.toc b { font: 600 13pt Inter; }
.toc span { color: var(--muted); font-size: 10pt; }
.howto { background: var(--sky50); border:1px solid var(--sky100); border-radius: 12px; padding: 12px 16px; margin-top: 12px; }
.howto b { font-weight: 650; } .howto p { margin: 4px 0 0; font-size: 9.8pt; }
.roles { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.role { border:1px solid var(--line); border-radius: 14px; padding: 14px 16px; background: #fff; border-top: 4px solid var(--sky300); }
.role h3 { font: 650 12.5pt Inter; } .role p { margin: 6px 0 8px; font-size: 9.8pt; color:#33475C; } .role span { font-size: 8.8pt; color: var(--action); font-weight: 600; }
.sub { font: 650 13pt Inter; margin: 20px 0 8px; }
.lead { font-size: 11.5pt; margin: 0 0 12px; }
.flow { display:grid; grid-template-columns: repeat(7, 1fr); gap: 12px; }
.flow .step { position: relative; background: var(--sky50); border: 1px solid var(--sky100); border-radius: 10px; padding: 8px; font-size: 8.6pt; line-height: 1.3; font-weight: 500; }
.flow .step span { display:block; width: 18px; height:18px; border-radius:50%; background: var(--action); color:#fff; font: 700 8.5pt/18px Inter; text-align:center; margin-bottom: 5px; }
.flow .step:not(:last-child)::after { content: "→"; position: absolute; right: -11px; top: 42%; color: var(--action); font-weight: 700; font-size: 9pt; }
.small { font-size: 9.3pt; color: var(--muted); } .center { text-align:center; }
.arch { display:flex; align-items:stretch; gap: 10px; margin: 4px 0 6px; }
.arch .box { flex:1; border-radius: 14px; padding: 14px; background: linear-gradient(180deg, var(--sky50), #fff); border: 1px solid var(--sky100); }
.arch .box b { display:block; font: 650 12pt Inter; color: var(--action); } .arch .box span { font-size: 9.4pt; color: #33475C; }
.arch .arrow { align-self:center; font-size: 18pt; color: var(--action); }
.layers { display:grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.layers div { border:1px solid var(--line); border-radius: 12px; padding: 12px; }
.layers span { display:inline-block; width: 22px; height:22px; border-radius: 50%; background: var(--ink); color:#fff; text-align:center; font: 700 10pt/22px Inter; }
.layers b { display:block; margin: 6px 0 4px; font-size: 10.4pt; } .layers p { margin:0; font-size: 9.2pt; color:#3A4E63; }
table.terms { width:100%; border-collapse: collapse; font-size: 9.6pt; }
.terms th { text-align:left; font: 600 8.8pt Inter; text-transform: uppercase; letter-spacing:.05em; color: var(--muted); border-bottom: 2px solid var(--line); padding: 6px 8px; }
.terms td { border-bottom: 1px solid var(--line); padding: 7px 8px; vertical-align: top; }
.terms td:first-child { font-weight: 600; white-space: nowrap; }
.terms.code td:first-child, .terms.acc td:nth-child(2) { white-space: nowrap; }
.terms.plan td.t { color: var(--action); font-variant-numeric: tabular-nums; }
.terms.plan td:nth-child(2) { white-space: nowrap; font-weight: 600; }
.two { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 12px 0; }
.card { border:1px solid var(--line); border-radius: 14px; padding: 14px 16px; }
.card h3 { font: 650 11.5pt Inter; margin-bottom: 4px; } .card p { margin: 4px 0 0; font-size: 9.6pt; color:#33475C; }
.card .big { font: 600 14pt Inter; color: var(--action); margin: 2px 0 4px; }
.steps { list-style:none; padding:0; margin: 0 0 8px; }
.steps li { display:grid; grid-template-columns: 26px 38px 86px 1fr; align-items:center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
.steps .n { width: 22px; height: 22px; border-radius: 50%; background: var(--action); color:#fff; text-align:center; font: 700 9.5pt/22px Inter; }
.steps .t { font: 650 9.5pt Inter; color: var(--action); font-variant-numeric: tabular-nums; }
.steps p { margin:0; font-size: 9.8pt; }
.opt { font-style: normal; font: 600 8pt Inter; color: var(--amber); border: 1px solid #EBC995; border-radius: 999px; padding: 1px 6px; margin-left: 4px; }
.who { font: 650 8.4pt Inter; border-radius: 999px; padding: 3px 8px; text-align:center; }
.who.margaret { background: var(--sky100); color: #12456E; } .who.doctor { background: #E7F3EC; color: #1E6A45; } .who.pharmacist { background: #FBF0E0; color: #8A5300; } .who.owner { background: #ECEAF6; color: #3D3A7A; }
.limits { margin: 0; padding-left: 18px; font-size: 9.8pt; } .limits li { margin: 4px 0; }
`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;650;700&family=Fraunces:opsz,wght@9..144,600&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<style>${css}</style></head><body>${pages.join("\n")}</body></html>`;
fs.writeFileSync(`${D}/guide.html`, html);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`file://${D}/guide.html`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: OUT, format: "Letter", printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log("wrote", OUT);
