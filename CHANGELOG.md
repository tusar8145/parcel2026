# Changelog

What's new in Delivery Fast, newest first. The top version is shown at the bottom of the super admin
sidebar, and "What's new" there lists these notes.

Every fix or feature adds a new version at the top: `## x.y.z — YYYY-MM-DD`, then one short line per
change (`- …`), written for the people who use the panels. Fixes raise the last number (1.0.0 → 1.0.1),
new features the middle one (1.0.1 → 1.1.0), big changes the first one (1.1.0 → 2.0.0).

## 1.72.0 — 2026-12-09
- Super admin › merchant lists: a Login column shows who signs in for each merchant (mobile and last sign-in), and a "No login" tab lists the merchants nobody can sign in to yet.
- Super admin: "Set up login" gives a merchant without one a sign-in account (a new mobile with a password, or an existing account).
- Super admin › Manage: one login can be given access to several merchants ("Give access to another merchant") or removed from one ("Remove from this merchant"); the person is signed out once so the change applies at once.
- Merchant panel: people with several merchants open on "All merchants": Overview, New and All orders/requests, Pickup requests and search cover all of them, with a Merchant column and filter. Money stays per merchant, so Balance, Reports and Settings ask which merchant first.
- Merchant panel: the merchant switcher lists "All merchants" and every merchant; creating an order, importing or requesting a pickup from All merchants asks which merchant it is for.
- Merchant panel › Balance: an owner of several merchants sees the money of the merchant open now (it could show another of their merchants).

## 1.71.1 — 2026-12-09
- Courier Operations: the menu shows the number of open support tickets as soon as the panel opens and keeps it up to date (it showed only after opening Support tickets).

## 1.71.0 — 2026-12-07
- Scan desk › Rider operation: no rider to choose. Scan a parcel and the step is done for the rider it is assigned to (pickup rider for Pickup from merchant; delivery rider for Start deliveries, Deliver and Could not deliver; the return run's rider for Returned to merchant). A parcel with no rider assigned is refused. The rider's pay and cash are counted as before, and each line in the log shows the rider.
- Operations app 1.14.0: Rider operation the same way, for operations staff and franchise hubs: no rider to choose, each scan is done for the rider the parcel is assigned to, and a parcel without one is refused.

## 1.70.0 — 2026-12-07
- Operations app 1.13.0: Return rider assign starts with a short setup: "Return complete too" (off by default), the rider and the reason. Turned on, each scanned parcel is returned to its merchant at once and the rider is optional (no hub needed either). Franchise users have it too.

## 1.69.0 — 2026-12-06
- Scan desk › Return rider assign: new "Return complete too" checkbox. Each scanned parcel is returned to its merchant at once, no return run to send out and no rider scan. The rider and the hub are optional then; with a rider, the rider's return pay counts as before.

## 1.68.3 — 2026-12-05
- ×4 per page: the QR code and "Scan to track" sit higher, well clear of the "Received by" line.

## 1.68.2 — 2026-12-05
- Prints: "Received by" asks only for the name (and signature), relation and date; Identification is gone.
- Prints: the "Received by", "Relation" and "Date" captions are small and grey like the other field captions ("DOCUMENT TYPE").
- ×4 and ×8 per page: each slip sits in the middle of its own equal piece of the page with the same margin all round, and faint dashed lines show where to cut.

## 1.68.1 — 2026-12-05
- Prints: grey text is darker so it reads clearly on paper, the delivery address too.
- Prints: "Received by (Name)" on the first line; Relation, Date and Identification together on the second, with room to write between the lines (×4, ×8, labels, A4 and POS).
- Prints: the full Delivery Fast logo at the top instead of the small icon and name.
- ×4 and ×8 slips: bigger address and "Received by" text; billing words (e.g. "Prepaid · billed monthly") no longer printed, as the slips are stuck on the parcel.

## 1.68.0 — 2026-12-05
- Courier Operations › Phone scanner: with no scan box open, a code scanned on the phone opens straight in the top bar's search with the parcel's details (no "Open parcel" step).
- Operations app › Riders: a new "Rider report" button opens a table of riders with today's numbers (change the dates): assigned, out for delivery, delivered, failed, success rate, picked up, COD collected and cash held now, with totals. Hub Managers and franchises see their own hub's riders; operations managers see every rider and can filter by hub.
- Operations app, franchise hubs: a search button next to the notifications bell; type or scan a tracking ID, CN or phone to see the parcel's full details (view only).
- Merchant app: an order's details now show everything the merchant panel shows: tracking steps, needs-info and failed-delivery notes, live rider location, recipient, shipment, price, Hub Pickup, return and proof of delivery with its photo.
- All three apps: buttons at the bottom of a screen (such as Confirm delivery) no longer go under the phone's own back/home buttons.

## 1.67.0 — 2026-12-01
- Super admin › Hubs & zones: each Hub Manager and Franchise user card shows the person's avatar (their initials on their own colour) and whether they are the Hub Manager or a Franchise user.

## 1.66.0 — 2026-12-01
- Merchant Overview: a second row of cards, like the first: how many parcels are Picked up, At hub, In transit and Out for delivery right now (Delivered and Needs attention are in the first row); a click opens All requests showing just those. They take the place of the small status tiles.
- Super admin: the four AI settings (AI Scan with phone, AI CN Scan, AI Product & Address, AI best route) are grouped under Operational › AI settings.
- CN_Scan is written "CN Scan" in Courier Operations and super admin.
- Courier Operations › Log in as: starts on full access (for those allowed it) and 30 minutes, and "Open in a new tab" opens the account at once, without a second confirmation.

## 1.65.0 — 2026-12-01
- Merchant Overview: how many parcels are Picked up, In transit, Out for delivery and Delivered right now; a click opens All requests showing just those.
- Merchant Services & pricing: simpler: a small card per kind of service, one line per service (included, its price, or Request), packed without gaps; the worked examples are gone (the calculator gives any price).
- Merchant Support: a smaller conversation area; attachments stand out (highlighted, with a paperclip), and so does the reply's file box once files are chosen.
- Merchant All requests and New requests: the filters no longer touch the line above them.
- Merchant panel: the parcel side panel closes when you click outside it.
- Courier Operations › Log in as: the reason is optional, and "Tell them" starts on No.

## 1.64.0 — 2026-12-01
- Merchant panel search works like Courier Operations: the search box opens a large window; a tracking ID, CN, order reference, phone number or name shows the parcel at once, with its tracking steps and history, map, recipient, shipment, price, proof of delivery and the messages to you and your customer. Only your own parcels, and only what a merchant may see (no staff notes or hub work). Searching by a name or part of a tracking ID works again (it showed "couldn't reach Delivery Fast").
- Merchant Overview: four cards instead of eight (booked, delivered with the success rate, the money, needs attention); the two columns line up and the chart's last time is no longer cut off.
- Merchant Services & pricing: the plan in one card (no more "in force since 1 Jan 1970"); every service in one list with its price, "In your plan" or "Request"; route prices in one table; the price calculator shows the price beside the form. The SMS & email tab no longer turns the page blank.
- Merchant API & Webhooks: three tabs (API keys, Webhooks, Documentation); the base URL and the endpoints are shown as written (they were in capitals); webhook events in two columns.
- Merchant Support: a help desk: your tickets on the left (search; Open, Waiting for you, Closed, All), the conversation on the right as a chat with the reply box at the foot, a note when a ticket waits for your reply, and the new-ticket form in the same place.
- Merchant Settings: a section menu on the left with each section's state, the section's form on the right in the page (no popups), and what is left to finish setting up at the top.
- Merchant panel: page titles without the extra line above them; panels side by side line up (Overview, API & Webhooks; also in Courier Operations).

## 1.63.0 — 2026-11-30
- Riders sign in only in the Delivery Fast Rider app: the website, the Merchant app and the Operations app tell them "Riders sign in with the Delivery Fast Rider app." A rider still signed in on the website is signed out. People who are also staff or a merchant still sign in on the web, to that panel.
- The rider web pages are gone: their old address opens the app download page, and an approved rider applicant is sent there too.
- "Log in as" no longer opens riders (Courier Operations › Riders, super admin): there is no rider web page to open.
- Merchant panel (E-commerce and Banking & Financial): the same look as Courier Operations and super admin: the orange menu with the landscape and a light box on the open page, flat rounded buttons, white fields, white tables, square status labels, and Inter lettering in the same sizes. Every page, button and count is where it was.
- Merchant, Rider and Operations apps (Merchant 1.5.0, Rider 1.10.0, Operations 1.11.0): the same orange colours and Inter lettering as the web panels, square status labels (parcels on the move in blue), and new icons: a shop, a map pin with a parcel, and a warehouse, white on orange. On the phone they are named DFL Merchant, DFL Rider and DFL Operations.

## 1.62.0 — 2026-11-29
- Courier Operations and super admin: a new look in warm orange on cream: the menu with a landscape and a light box on the open page; flat rounded buttons (orange for the main one, light brown for the others); white fields that turn orange while you type; filters as tinted buttons; white tables with quiet lines; square status labels in capitals (each status colour means the same as before); tabs with a line under the open one. Every page, button and count is where it was; the merchant panel is as before.
- Courier Operations and super admin: the lettering is Inter, in the same sizes as before.
- Courier Operations on phones: pages stay as wide as the screen (Riders ran off to the right).
- Website: the panels' colours: cream pages with white cards, orange buttons and links, orange bands (top bar, page headings, log in, steps) and a brown footer; the delivered, on the way and needs a look labels are green, blue and yellow; the price summary on the Pricing page is grey. Words and typeface are as before; /classic is unchanged.
- Website: Back at the top of a page goes to the page you came from (it always went home).
- Website: fields and dropdowns as in Courier Operations: every dropdown opens the same list (a search box in longer ones), and +880 with the number is one field. Larger words on the log in and sign up buttons.
- Website: wider forms. Request a pickup is as wide as the page (it was 900 pixels, now 1200); Sign up, the price form and the customer area forms (booking, profile, addresses, support) are wider too.

## 1.61.2 — 2026-11-25
- Website: the uploaded logo is white in the navy footer, so its dark letters can be read.

## 1.61.1 — 2026-11-25
- Website: the menu no longer moves over the logo when a logo is uploaded in Branding & company; the logo has a fixed place in the header and is there from the start.
- Website: going from page to page is smooth: the header stays in place, the page fades in (no blank screen), the lettering no longer changes width while loading, the menu highlight is there at once and the footer no longer jumps. Pages open sooner too (fetched when you point at their link).
- Website: Log in and Sign up keep the header on screen while the sign-in is checked.

## 1.61.0 — 2026-11-25
- Website: a new design, now the main site: navy and yellow, a top bar with contact details, a quick tracking box and log in, a Help menu, Merchant Login and Merchant Dashboard buttons, a hero with an example tracking strip, picture cards for the services, a one-row price estimate, a partner banner, and a navy footer with branches, contact and social links. Every page, form and feature is as before.
- Website: Log in and Sign up are a two-part card: a navy side with the title and what you get, and a roomier form with larger fields and a full-width button.
- Website: the rider, franchise and merchant applications get the same style: a navy panel beside the form (what you get and what happens next), clear numbered sections, larger fields and a full-width send button.
- Website: the Pricing page is easier to read: a navy panel beside the estimate, the options two to a row, and a navy price summary with the total in large yellow figures and the breakdown as small rows.
- Website: the menu shows where you are: the item you clicked is highlighted in yellow and stays so while you scroll.
- Website: every menu item has its own page: Services (each service in detail, delivery speeds and coverage), Partner with us (merchant, rider and franchise, and how to start) and Help (tracking, questions and answers, and how to reach us).
- Fix: being signed in to a panel and then opening the website could sign you out (the website asked twice for the session at the same moment, and the second ask was taken for a stolen token). A repeat within a few seconds is now a harmless race, and the website asks once.
- Website: someone already signed in who opens Log in or Sign up sees a full-screen “Opening your workspace…” loader and goes straight to their panel. While the sign-in is checked the whole page waits behind a loader; signed out, the login page then shows.
- Website: the previous design is still available at /classic (it stays until you choose “New website” in its footer).
- Website: a new look on every page (content unchanged): light headings with a bold word, coral accents and round buttons, coral and soft pink bands, centred service cards with round icons, white cards with soft shadows and a black footer, in the Nunito Sans typeface.
- Website home: the moving van picture is replaced by a still example of a tracked parcel (its route and each step up to delivery).
- Admin › Hubs & zones: a search box finds hubs by name or code. The Hub manager / Franchise column shows a card for each Hub Manager and Franchise user, with Manage (the same options as in Admin users & roles).
- Admin users & roles: a Hub Manager can run several hubs, ticked from a grouped list (as in Add rider) when inviting them and later with Manage › Change hubs. The table shows three hubs, then “See more”.
- Admin users & roles: Manage › Change franchise hub moves a Franchise user to another franchise hub (each user is on one franchise hub; a hub can have several). The user is signed out and their next sign-in opens the new hub's franchise. Finance Administrator and Merchant Support have no hub.
- Admin › Hubs & zones › More: Riders, Rates and one Inactive / Active switch (hubs are no longer deleted here; make them inactive) (for a franchise hub it turns the hub and its franchise off or on together; Suspend franchise and Deactivate hub are merged into it).
- Admin › Hubs & zones: More › Add hub manager (company hubs) and More › Add franchise user (franchise hubs) open the Admin users & roles invite form with the role and that hub already chosen.
- Admin › Hubs & zones: Franchise settlement (deduct when depositing / bill and pay, billing period) is a small “Settlement settings” window on the Franchise hubs group; the Settings › Franchise settings page is removed (its old address opens Hubs & zones).
- Admin › riders: Add and Edit rider are in parts (Rider, Hubs, Sign-in account (login)); the sign-in mobile, email and password are together.
- Admin users & roles › Invite: the form is in parts (Person and role, Hub, Sign-in account (login)); the sign-in mobile and email are labelled as such, and “How the account is finished” is two radio choices (Send an invitation / Set a password now); the email shows “(optional)” only for a Franchise user (staff must give one).
- Admin: the Sign-in account (login) part of the rider, merchant and administrator forms (and the merchant's Manage window) sits in one standard tinted box, so the login details stand out.
- Admin users & roles: Active and Suspended tabs (suspended and disabled staff and Franchise users are in Suspended). Hubs & zones shows only the hub's active Hub Managers and Franchise users.
- Admin users & roles: every Manage is a drop-down menu: View details, Edit name, mobile, email, Change hubs (Hub Manager), New password, Reset two-step verification (when it is on) and Suspend / Reactivate account. Hub Manager cards in Hubs & zones have the same menu.
- Admin › merchants: the Invite / Onboard form is in parts (Business, Business address, Sign-in account), so the owner's login mobile, email and password are clearly apart.
- Admin › merchants › Manage: a Sign-in account (login) part shows the owner's sign-in mobile, email and last sign-in, with Change mobile & email (optionally also the merchant's contact) and Set new password.

## 1.60.0 — 2026-11-24
- Courier Operations: a new menu look. Orange panel with a landscape, white capital letters and thin line icons; every page, count and fold-out is where it was.
- Courier Operations: your name and Sign out are now at the right end of the top bar (they were at the bottom of the menu).
- Courier Operations: the whole console follows the menu's colours: orange buttons, links, tabs and icons, warm backgrounds, softer cards and tables. Status colours (green, amber, red, blue) and the map colours mean the same as before.
- Courier Operations and super admin: the filled buttons no longer blink when the mouse moves onto them.
- Super admin: the same new design and colours as Courier Operations, menu included. Your name and Sign out are at the right end of the top bar; the version and What's new stay at the foot of the menu.
- Super admin: a shorter menu. Registrations and Approval center are one item, Registrations (it was the same page); its count shows new requests. Merchant Manage, Rider Manage, Monitoring, Send Message, Operational, Hub and Settings fold out; Settings holds Notification, Integration, Website & Branding and Mobile apps. Every page and old link still opens.
- Super admin: franchise hubs. Tick "Franchise hub" when adding or editing a hub; Franchise users are then made in Admin users & roles › Invite › Franchise. Until it has its first user, the hub works as a company hub.
- Super admin: a franchise is named after its hub and its commission belongs to the hub. A hub can have several Franchise users (Admin users & roles › Invite › Franchise, choose the hub); each can be edited, given a new password, suspended or reactivated there. Replace user is gone.
- Super admin: Rider Manage › Franchise riders lists franchise hubs' riders; super admins can add and edit them too. A franchise rider belongs to exactly one franchise hub (one hub is chosen, and the server refuses more). Each franchise hub's options (riders, rates, suspend) are in its row in Hub › Hubs & zones, where approved franchise applications also appear; Settings › Franchise holds only the settlement.
- Super admin › Admin users & roles: Invite has a Franchise type: it opens the franchise form (the franchise, its franchise hub, commission and the Franchise user's sign-in). Franchise accounts are listed there too, with Manage for their sign-in.

## 1.59.1 — 2026-11-23
- Operations app (franchise): Today, Parcels, Riders and Cash refresh by themselves when you open a tab, come back to the app and every minute, so a delivery made by a rider shows without pulling down to refresh.
- Operations app (franchise): parcels booked as drop-offs at the hub show on Today ("Waiting for drop-off") and in Parcels.
- Rider app: after signing out, the next rider who signs in on the phone no longer sees "(shift ended)" from the previous rider.
- Rider app: Account › Status follows the shift (Online, On break, Offline) instead of keeping the status from sign-in.
- Operations, Rider and Merchant apps: a screen that refreshes keeps showing its numbers until the new ones arrive, without a spinner.
- New apps: Operations 1.10.1, Rider 1.9.1, Merchant 1.4.6.

## 1.59.0 — 2026-11-22
- Operations, Rider and Merchant apps: an app that needs the forced update now shows the update page with its download button as soon as it opens, before the sign-in page.
- Operations app: the search (top bar) works like the web panel's search: type or scan a tracking ID, CN or phone and the parcel's details open at once (status, tracking steps and history, price, parcel details, proof of delivery), other matches as tags; a zone or area name shows the hub that serves it.
- Operations app: the Add rider form has proper space between its fields.
- Operations app: Problems and Find a parcel removed from More (the search covers them; Problems stays on the Today page).
- Operations app: Riders (More) shows when each rider was last seen, a Directions button to them in Google Maps and the riders on the map; on the Map tab, a rider's card has Directions in Google Maps.
- Rider app: Today shows your hub and its address, with Directions there in Google Maps.
- Rider app: Returned to merchant, after choosing the return run: the merchant's address with Directions in Google Maps and Call, then scan the parcels there; Returns' Map button is now Directions.
- Operations app 1.10.0, Rider app 1.9.0, Merchant app 1.4.5.

## 1.58.1 — 2026-11-22
- Scan desk: the group headings in the left list (At the hub, Hub collection, CN labels, Rider operation) are in the panels' disabled grey, so they read as labels, not tabs.

## 1.58.0 — 2026-11-22
- Operations app 1.9.0, Scan made simple, in groups. At the hub: Receive at hub (every arrival: first mile, failed deliveries back, hub transfers, returns), Hub transfer, Hub return, Delivery rider assign, Return rider assign, Assign pickup rider. Hub collection. CN labels: CN Assign Merchant, CN Scan Details. Rider operation.
- Rider operation (Operations app and Scan desk): choose a rider and do their rider app steps for them, with the rider app's own rules: Pickup from merchant, Receive from hub, Start deliveries, Deliver (code, signature or photo; cash; partial), Could not deliver (try again or return to sender), Returned to merchant. You are recorded as the one who entered each step; the rider's pay and cash are as if the rider did it.
- Removed from the Operations app's Scan: Pickup entry, Out for delivery, Delivery entry, Failed delivery entry, Receive from rider, Return issue, Send out return runs, Return entry (Rider operation and Receive at hub do their jobs). Removed from More: Assign pickup riders, Assign delivery riders.
- Scan desk (web) has the same names and groups as the app, with the group headings in the left list; CN Scan Details is new on the web (a photo of the parcel with its CN).
- Rider app 1.8.0: Scan in three groups. First mile: Pickup from merchant, Hand over at hub (optional). Last mile: Receive from hub (optional, now for deliveries and returns), Start deliveries, Deliver, Could not deliver, Returned to merchant. CN labels: CN Assign Merchant, CN Scan Details. Account no longer has Returns to merchants.
- Franchise hubs (Operations app): Scan is the same as the Operations app's without CN labels: Receive at hub, Hub transfer, Hub return, Delivery rider assign, Return rider assign, Assign pickup rider, Hub collection, Rider operation (their own riders). Deliver / not delivered without a rider stay on Parcels, taking a rider's cash on Riders and Cash.

## 1.57.3 — 2026-11-22
- Scan desk: the tabs on the left look and move like the main menu: the open tab's blue box (without a bar beside it) slides to the tab you choose, and a tab under the mouse nudges right instead of turning grey.

## 1.57.2 — 2026-11-21
- Panels (Operations, merchant, super admin): messages at the bottom of the screen show above an open dialog instead of behind its blurred background.
- Parcel lists (All parcels, New orders and the other journey pages): Rows per page sits in the top right corner of the table, on the title line, whatever the screen width.

## 1.57.1 — 2026-11-21
- Excel import: checking a file with AI import on is faster. The products and addresses the lists don't match go to the AI in smaller groups that are answered at the same time (up to 6 at once), instead of one long answer; the result is the same. The rows are also priced several at a time.
- All parcels and New orders: Rows per page is above the table too (next to the search), with 50, 100, 200, 500 and 1000 rows.
- All parcels: the In transit, At hub and Exceptions cards above the list are gone.

## 1.57.0 — 2026-11-21
- Import history: pin several imports at once. Pin now stays in the history (the button turns to Unpin), and "Show N pinned in New orders" opens New orders with all their parcels together; each pinned import has its own × there, and "Unpin all" clears them. All parcels follows the pins too (each tab shows only the pinned imports' parcels in its line, and its export follows them).
- Import history can be filtered by date: From and To (the days the files were uploaded), with Clear dates.
- Excel import preview: a Product (optional) choice next to Delivery type and Priority, always shown (greyed out when no products are set up for that kind of merchant). Choosing a product applies it to every row at once, also the rows whose file gave another one (the price and messages follow it); "Each row's own (from the file)" brings the file's products back.
- Import from Excel window: the Merchant choice is wide (the full name shows) and Category, First mile, Drop-off hub, Last mile and Product type are short, all on one line.
- Menus: items with a sub-menu (Notification settings, Send Message, Operational settings, Hub settings) have the same weight as the other items; only the open page stands out.
- Courier Operations menu: Parcel journey folds like the super admin's sub-menus. Closed it is one item with everything waiting across its steps; tap it to slide open steps 1–7, and it opens by itself on one of those pages.
- Courier Operations menu: the open page is shown as in the super admin menu, a blue box with white text, icon and count that slides from item to item (it stays white under the mouse too).
- Scan desk: CN_Merchant is now called CN Merchant (the tab, its panel and the messages; the page address stays the same). The Operations and Rider apps show the new name from their next version.
- Courier Operations: Scan desk's tabs are a vertical list on the left of the page, like a menu, with the open tab in blue (on a phone a row on top that scrolls to the open tab). Reports and Accounts have no tab row any more: their tabs are sub-items of the menu, folding open like Parcel journey (Accounts with its counts). Other pages keep their tabs on top.
- The Print button above parcel lists reads "Print…" again (it showed "Printâ€¦").
- Security: the website runs on Next.js 16.4.6 (16.4.1 had known moderate issues: cache data leaking between requests, an image SVG check bypass, response injection on self-hosted sites).
- Courier Operations: the parcel details panel on the right closes when you click outside it (not when a dialog, menu or photo it opened is in front; clicking another parcel shows that parcel instead).

## 1.56.1 — 2026-11-21
- Live network map (Today, Delivery, Transfers) opens zoomed in on where the work is: riders, parcels and vehicles (and your own hub), instead of the whole country. A rider or vehicle far from the rest no longer zooms it out.

## 1.56.0 — 2026-11-15
- Returns go through the central hub: Scan desk has two new tabs, Return issue (choose the reason and scan; choose a rider only when that rider takes the parcels straight to the merchant, or send them to the central hub in the same scan) and Return transfer (returns held at a hub leave for the central hub, which receives them on Receive entry and puts them on return runs).
- Return issue and Return transfer show the returns held at the hub with their next step, what's on the way to the central hub, and the return runs planned and out.
- Operations app 1.8.0: the Scan tab is grouped by the work (Receive at hub, Delivery, Rider back at the hub, Hub to hub, Returns to merchant in 5 steps, CN labels), with Return issue, Return transfer and a new "Send out return runs" screen; More is grouped too.
- The sign-in page of the Merchant (1.4.4), Rider (1.7.2) and Operations (1.8.0) apps no longer shows the company logo. Install the new apps from /apps.

## 1.55.1 — 2026-11-14
- Rider app 1.7.1 and Operations app 1.7.0 now report their real version, so they no longer show "no longer works" after installing. Install them again from /apps.

## 1.55.0 — 2026-11-14
- Scan desk › Receive from rider (new tab): at the end of the day choose the rider; the list shows the failed deliveries they still hold, with the reason and their choice (try again / return to sender). Scan each one to receive it at the hub, to deliver again or to send back. A parcel of another rider is refused.
- Rider app 1.7.1: a failed delivery with "Return to sender" shows as "Return to sender" (not "Retry scheduled"), with the reason and "Hand it in at the hub".
- Operations app 1.7.0: Receive from rider asks for the rider and counts down what they still hold.

## 1.54.0 — 2026-11-14
- The old (classic) Courier Operations, merchant and super admin panels are removed.
- The "Classic console" / "Classic panel" links are gone from the menus.
- The old addresses are gone: the panels are /ops (Courier Operations), /merchant (merchants) and /admin (super admin). Sign-in, notifications and e-mails open them directly.
- Operations app 1.6.1: works with the new address (install it again from /apps; older versions can no longer sign in).

## 1.53.0 — 2026-11-14
- Courier Operations › Scan desk: an unused pre-printed CN label scanned on Receive entry or Receive & assign rider becomes its parcel at once and is received at the hub (and given to the rider); after that it works like any parcel. No separate step first.
- Scan desk › CN_Merchant: choose the hub and the merchant, then scan CN labels; each becomes (or is given to) that merchant's parcel.
- CN_Merchant also works on a finished parcel (delivered, returned, cancelled): its open money moves to the merchant's account (not once settled). CN_Scan still fills in a finished parcel's recipient details (not COD).

## 1.52.2 — 2026-11-14
- Courier Operations parcel details: Proof of delivery is now just above Messages (side panel and search window).

## 1.52.1 — 2026-11-14
- Courier Operations parcel details › Proof of delivery: the signature or photo shows in place; click it to open it large (close with a click, Esc or ✕), with a Download button.

## 1.52.0 — 2026-11-14
- Courier Operations moves smoothly: dialogs rise and fade in and fade out when closed, the parcel side panel slides in and out, the selected menu item's highlight slides to the item you click, menu items nudge on hover (as in the super admin panel), dropdowns and notifications ease in, and a new page fades in (changing tabs has no effect).
- Search window: Messages shows each message as in the side panel, with the message that was sent right inside its box (text with codes hidden, to whom, when); messages outside the plan follow. Proof of delivery sits under the map; the tracking history takes 90% of the width with View more on the right.

## 1.51.3 — 2026-11-14
- Courier Operations search window: the first matching parcel opens at once (other matches as tags), with its status under the search box. Wider window that scrolls up and down like a page (nothing scrolls sideways).
- Its details in three columns: actions, map and price on the left; the parcel, proof of delivery and staff notes in the middle; messages and messages sent on the right.
- Tracking at the top: a step bar (Booked, Picked up / at hub, In transit, Out for delivery, Delivered), then the latest event with View more on the right, which slides the full history open.
- Parcel details no longer show the "Not for this parcel" message list (side panel and search window).

## 1.51.2 — 2026-11-14
- Courier Operations search window: a smaller search box with a single border when you type in it. Results fill the window as cards; choosing one shows its full details over the whole window, laid out as cards in columns (long ones scroll inside their card), with Back to results and the other matches one click away.

## 1.51.1 — 2026-11-14
- Courier Operations search: the search icon no longer overlaps the text in the top bar.
- The search window is larger, with a rounded search box: results on the left, and the chosen parcel's full details on the right (everything the side panel shows, with its actions). The first match opens at once; arrow keys move between results. On a phone the details open over the results with a back button.

## 1.51.0 — 2026-11-14
- Courier Operations: the top search (Tracking ID, CN, phone or zone) opens a larger search window, with the search box ready to type in. Matching parcels show as cards as you type (status, recipient, merchant, destination, hub, COD); use the arrow keys and Enter, or click one to open it in the side panel as before. A zone or area name shows the hub that serves it. Closes with Esc, the ✕ or a click outside; press / to open it.

## 1.50.3 — 2026-11-14
- Courier Operations live network map (and the Operations app's map): franchise hubs and their riders are no longer shown.
- Courier Operations › System guide shows Numbers, Money flow and Roles (Parcel lifecycle, Notifications and Where to change removed).

## 1.50.2 — 2026-11-14
- Super admin menu: hovering an item no longer shows a background box or shadow.

## 1.50.1 — 2026-11-14
- Super admin menu: the selected item's highlight now slides to the item you click instead of switching off and on.
- Super admin menu: CN_Scan AI is now AI CN_Scan; Messaging is now Send Message, and Recent messages is under it.

## 1.50.0 — 2026-11-14
- Super admin menu: its own background, smooth hover and selection effects, and sub-menus that slide open and closed.
- Super admin menu names: AI address reading is now AI best route, AI import is AI Product & Address, Scan with phone usage is AI Scan with phone.
- SMS messages, Email messages and Push messages each have their own icon.
- Super admin › System guide shows Numbers, Money flow and Roles (Parcel lifecycle, Notifications and Where to change are no longer shown there).
- Integration settings: SMS limits and message settings now come after Firebase push.
- Recent messages: each message shows what was sent (codes and private links hidden), the event, the parcel and its merchant; filter by period, channel, status, merchant or tracking ID; and a Per merchant view counts each merchant's SMS (or emails) in the chosen period.
- Super admin: the version and What's new are at the bottom of the menu again, with every version's changes, a version list and a search.

## 1.49.0 — 2026-11-14
- Ops and Rider apps: two new tasks for pre-printed CN labels, in any order. CN_Merchant: choose a merchant, then scan CN labels one after another; each becomes that merchant's parcel. CN_Scan: the camera stays on; with the CN barcode and the recipient in the frame, tap Capture and the photo is sent while the camera stays ready for the next parcel; the AI reads the recipient, phone, address and COD into that CN's parcel.
- A CN label's first scan makes its parcel (one CN, one parcel; later scans add to it and never overwrite: a difference is shown to check). Operations' scans receive it at their hub; a rider's waits for drop-off at the rider's hub. It then works like any parcel (transfer, rider, out for delivery…) and needs no address to be delivered. Its messages start once its merchant is known.
- Courier Operations parcel details: a CN parcel's photos with what was read (and any difference), and for every delivered parcel a map of where the rider recorded the delivery.
- Every delivery now keeps where the rider recorded it (the phone's location), with or without proof.
- Super admin › Operational settings › CN_Scan AI: AI reading on/off, a daily limit, and the photos, readings and estimated cost per day. Off: photos and CNs are kept and the details are typed in Courier Operations.
- Rider and Ops apps: signing in the signature box no longer scrolls the page.
- Super admin › Platform overview: a full-width Trend section with booked (not cancelled), delivered and returned parcels per day of a chosen month or per month of a year, compared with the previous month or year up to the same point, and whether things are getting better or worse.
- Super admin › Live map: Hubs and Franchises start unticked.
- Rider app 1.7.0, Operations app 1.6.0.

## 1.48.0 — 2026-11-13
- New orders › Scan with phone: the phone page has a Live camera. The camera stays on in the page; point it at the label and tap Capture, and the photo is sent in the background while the camera stays ready for the next parcel (a light button where the phone allows it, and the screen stays on). Take photo (the phone camera app) and Choose photos still work as before.

## 1.47.0 — 2026-11-12
- Service plans & pricing › New package: "Copy from an existing package" fills in everything (services, message channels, prices, description) from another package of the same category (Banking & Financial, E-commerce or Customer). Change anything before saving; the name is yours to give.

## 1.46.1 — 2026-11-12
- Service plans & pricing: Parcel notifications and Support notifications are now a table like Global notifications (message, recipient, SMS, Email, Push). Hover a message to see its text (view only). Channels switched off in Global notifications are clearly greyed out and marked "Off in Global notifications"; a message not in the plan greys out its channels.

## 1.46.0 — 2026-11-12
- Service plans & pricing: each parcel and support message now has its own SMS, Email and Push ticks. A channel switched off in Global notifications shows greyed out and unticked, and a message switched off on all three there is not listed.
- A channel unticked in a service plan is not sent for that message on the plan's parcels (kept on each parcel as booked). With the Delivery code SMS unticked, OTP proof is not offered.

## 1.45.1 — 2026-11-12
- Banking & Financial now comes first everywhere, then E-commerce, then Customer: the super admin menu (Banking & Financial merchants above E-commerce merchants), Service plans & pricing and Import settings tabs (opening on Banking & Financial), and in Courier Operations the All parcels tabs, the Merchants tabs (opening on Banking & Financial) and the Accounts tabs.

## 1.45.0 — 2026-11-12
- Booking (Courier Operations, merchant panels, Excel imports): "Delivery proof required" (ticked by default) and "Set specific proof" to choose one of the service plan's proof methods (signed invoice photo, OTP or signature).
- Rider app 1.6.2: a parcel booked without proof required can be delivered with "No proof"; a parcel with a specific proof takes only that one. The server refuses a delivery without the proof the parcel needs.
- Parcel details show the delivery proof as booked.
- Parcel details › Messages follow the parcel's journey: e.g. a collect-from-hub parcel lists no "Out for delivery", a hub drop-off no pickup messages, merchants no pickup or failed-attempt messages; "only if" messages (failed attempt, return, cancellation) are marked, and the ones that don't apply are listed with the reason.

## 1.44.0 — 2026-11-12
- Each Android app has its own icon: Rider (motorbike, navy), Operations (warehouse, blue), Merchant (shop, yellow). New apps: Rider 1.6.1, Operations 1.5.1, Merchant 1.4.3.
- "Update the app" page: the download link itself can be tapped too, the browser is tried several ways, and when none opens the link is copied to paste into Chrome.
- App download page (/apps, "Get the apps" in Courier Operations): each app shows its icon and a QR code to scan with the phone camera.

## 1.43.0 — 2026-11-12
- Super admin › Monitoring › Live map: riders, hubs, operations managers, Hub Managers and franchises on one map, each shown by a tick box (and "Online only"), or one hub / one franchise with its riders. Click a rider: online / offline, last active, today's path, the parcels they carry and the ones they went out with (delivered, failed, return) with the minutes each delivery took; any earlier day too. Click a staff member: their path.
- Rider app 1.6.0 sends where the rider is also off shift (every 15 minutes while the app is open); on shift as before.
- Operations app 1.5.0 sends where operations managers, Hub Managers and franchises are, every 2 minutes while the app is open (nothing when it is closed).

## 1.42.0 — 2026-11-12
- Rider app 1.6.0 › Deliveries: "Best route" puts the open deliveries in the best order from where the rider is (stop numbers on each parcel), and "Google Maps" navigates through the next stops. The list follows today's plan, also when the plan was made in Courier Operations › Route planner.
- Super admin › Operational settings › AI address reading: when an address can't be found on the map as written, AI rewrites it (area, road, landmark) and searches again, so route plans place the parcel at its address instead of the zone centre. On / off, a monthly USD limit and a daily limit, this month's and today's use, the last 30 days and recent addresses. Off or at a limit, everything works as before.
- Rider app has its own icon (a motorbike), so it is easy to tell apart from the Operations and Merchant apps.

## 1.41.0 — 2026-11-12
- Forced app updates: super admin › Mobile apps sets the lowest version of the Operations, Rider and Merchant apps that may still be used. An older app stops working and shows an "Update the app" page with the download link.
- New apps: Operations 1.4.0 (Riders: add a rider with a password, copy the sign-in details, set a new password), Rider 1.5.1 and Merchant 1.4.2. From these versions on, an update can be forced; apps installed before keep working.

## 1.40.0 — 2026-11-12
- Hubs & zones and Admin users & roles: each group (Inside Dhaka…, or a role) has its own light-coloured heading row.
- Admin users & roles › Manage: "Edit details" (name, mobile, email) and "Set new password" for another administrator (they are signed out everywhere).
- Hub Managers see only their own hub: Courier Operations lists, counts and riders show that hub (no "All hubs"), and the hub's name is shown next to their role.
- Operations app: a Hub Manager's hub list holds only their own hub.
- Operations app › More › Riders (operations managers and Hub Managers; franchise hubs in their Riders tab): add a rider with a password (no invitation is sent), then copy the mobile, email, password and the rider app's download link; set a rider's new password.
- Franchise panel: adding a rider with a password no longer sends an invitation.

## 1.39.1 — 2026-11-12
- Fix: the app download page shows the versions you actually download (Rider 1.5.0, Operations 1.3.0), with matching file names.

## 1.39.0 — 2026-11-12
- Admin users & roles › Invite administrator: choose "Send an invitation" (the exact SMS is shown first) or "Set a password now" (the account is ready at once, no invitation is sent). A Hub Manager's hub is picked from a grouped list.
- Admin users & roles: the administrator directory is grouped by role, with a role filter.
- Hubs & zones: hubs are grouped as Inside Dhaka, Dhaka sub-urban, Outside Dhaka and Franchise hubs, with a new column showing each hub's Hub Manager (or the franchise and its account): name, mobile and email.
- Super admin menu: "Location settings" is now "Hub settings", and Franchises moved there, after Hubs & zones.
- Franchises › Account: change a franchise's sign-in name, mobile and email, and set a new password.
- Franchise panel › Add a rider: set the rider's password; the rider signs in to the rider app with the mobile number and that password.
- Super admin › Riders › Add rider: hubs are grouped (Inside Dhaka, Dhaka sub-urban, Outside Dhaka) with a search box; franchise hubs are not listed.
- Courier Operations: "Add rider" is removed; riders are added in super admin › Riders.

## 1.38.0 — 2026-11-12
- Invite a merchant › "Onboard directly": the merchant and the owner's sign-in account are made at once, active, with no invitation link or application (business address, an optional password to share yourself, and the "approved, sign in" SMS off by default with its text shown first). KYC still unlocks COD payouts and API keys.
- Fix: signing in with an account that has no panel (e.g. made by a merchant invitation with a password) no longer reloads /account again and again: it opens the home page with a note. Such invited accounts are now customer accounts, like a website sign-up.

## 1.37.0 — 2026-11-12
- Super admin › Rider setup › Riders: the company's riders (franchise riders are under Franchises › Riders). Add a rider, and edit name, mobile, email, hubs, vehicle, zone, stops a day, active, and set a new password.
- A rider can work for several hubs: parcels of any of them can be assigned to them, and the rider app works at the hub nearest to the phone (when it opens, and from its location while on shift). Cash is handed over at that hub.
- Adding a rider, a franchise or inviting a merchant: the sign-in SMS is off by default and the form shows its exact text; tick "Send the sign-in message now" to send it. A password can be typed or generated to share yourself (a merchant invitation with a password makes their sign-in account now; they sign in and complete the application).
- Franchises: a "Riders" button lists each franchise's riders.
- Hubs & zones: "Find hub locations" gives hubs without a map location one from their address (else their zone), with the result to check.
- Courier Operations app 1.3.0: with several hubs, the hub nearest to the phone is chosen when the app opens. Rider app 1.5.0: works at the nearest of the rider's hubs.

## 1.36.0 — 2026-11-12
- Scan with phone: with AI import on, a photo whose label doesn't name the product gets one from what the photo shows; the import then matches it to a listed product or creates it.
- Courier Operations › Import history: "Pin" on an import shows only that import's parcels in New orders, whatever their status, also after moving to other pages. An "Unpin" button with the import and batch number sits next to Import history. The pin is kept on this device only and ends by itself after 6 hours.
- Service plans & pricing: each package has a "Charges" switch. On: the price form shows as before. Off: its parcels get no delivery charge, COD fee, re-attempt or return charge, and no charge is shown in booking forms, the import preview, parcel details, invoices and labels, or the merchant's plan page.
- Parcel details (operations and merchants): delivery type, priority and product (the merchant's own name; operations also see the system product in small text), the product's SMS / email / push, each message ticked at booking with whether its SMS / email went, how many are done and which SMS and emails were sent. Merchants never see the system product name.
- Excel exports (All parcels, New orders, merchants' orders): Delivery type, Priority and Product columns (operations also System product).

## 1.35.0 — 2026-11-12
- Excel import preview: the delivery address is a two-line box, so the whole address shows (and can be corrected).
- Excel import preview: each row's product, delivery type and priority can be changed from a dropdown; the row is checked and priced again. A row's own delivery type or priority stays when the messages change, until a delivery type or priority is applied to every row. Changing the product keeps the file's name on the parcel and its prints.
- Excel import preview: what AI import decided (product, district, zone) has a small "AI" tag.

## 1.34.0 — 2026-11-12
- Product categories are gone from everywhere (menu, products, booking forms, Excel templates, the import window and the AI). Each product now has its own SMS, email and push switches (Operational settings › Products: in Add / Edit, or click SMS / Email / Push in the list); every product took its old category's settings.
- Excel import, the product: the system matches the file's product name to its own (the same product under another spelling, size or colour, else the most similar one). Nothing close: the parcel is booked with the file's name. The parcel keeps both: the system's product and the name the file wrote; prints and screens show the file's name.
- AI import on: a name the system can't match goes to the AI, which picks the existing product or creates a new one; a new product's SMS / email / push come from the super admin's rule (AI import › Channel rule for new products).
- Import window: Delivery type, Priority and the messages to send are chosen on the second screen, with the file's rows (the first one preselected). Changing them checks and prices every row again ("Apply to every row"). The first screen's choices (merchant, first mile, last mile, product type) are shown there read-only.
- Prints (A4, 4 and 8 per page, labels, receipts): the delivery type and the priority are printed; long values (product, merchant, labels) go on to the next line instead of being cut.

## 1.33.0 — 2026-11-11
- Excel import: Delivery type and Priority are chosen in the import window for the whole file (the first one is selected when it opens; there is no "From the file" any more). The Excel templates no longer have Delivery type and Priority columns.
- AI import on: the import window has no Category choice and the template has no Category column. In the preview each row's Category shows before its Product: the product's category, or the one the AI chose (new products and categories are added to the system).
- No duplicate products: the same thing under another name (T-Shirt, T Shirts, tshirt XL black, Cheque Book / Cheque Books) is matched to the existing product, without the AI and without creating a new one.
- Fix: saving one AI import setting (for example the monthly limit) no longer switches the AI off or clears the channel rule.

## 1.32.0 — 2026-11-11
- Operational settings › AI import (new): Excel imports (merchant panel and Operations console) send the product names and addresses the lists don't match to AI (Claude Haiku). A name that is the same as a listed product (spelling, size, colour variants) gets that product; a new one becomes a new product in the right category, or a new category when none fits. An address in a thana that isn't listed becomes a new zone of its district, served at once by the nearest zone's hub. Everything it creates is tagged "AI created" (Products, Product categories).
- The super admin writes the channel rule for new categories (which get SMS, email, push); the AI sets each new category's switches from it.
- Each decision is remembered, so the same product name or misspelt zone never goes to the AI again; one file's names go together in a few parallel calls (about 3 seconds).
- On / off switch, a monthly limit in USD (the AI stops at the limit until the next month; imports never stop) and the log: each file's names sent, matched, created, tokens and estimated cost, by month.
- While AI import is on, the Excel template has no Category column (the product decides it); a file's own Category column is still used.

## 1.31.0 — 2026-11-11
- Super admin › Messaging (new menu): Push messages, SMS messages and Email messages. Send to every merchant and rider, all merchants, Banking & Financial or E-commerce merchants, riders, staff, website customers or chosen people; the page shows how many people it goes to (and, for SMS, how many SMS that is) and asks before sending. Each page keeps its history with sent / failed / waiting counts.
- Integration settings: SMS (mram), Email (Mailjet) and Firebase push each have an On / Off switch in their header. Off means nothing is sent on that channel, codes included. The "Send through … in production" and "Send push notifications" boxes are gone.
- The SMS limits and message settings moved to Integration settings, under the gateways. Notification settings › Channel & limits is gone (the gateway switches replace the channel switches).
- Global notifications now has every message in tabs, Parcel first (the separate Parcel notifications page is merged into it; old links open it).
- Recent messages: filter by channel (SMS / Email) and status, last 100 messages.
- Notifications: no push for people without the app (website receivers, applicants); receivers' emails (out for delivery, feedback, ready for collection, collection reminder) are off by default.
- Service plans & pricing: the services are one list, one under another. In Prices, Last mile (+ charge) and First mile start closed; for E-commerce Open box too.
- Operational settings › Fail delivery reasons (new), Return reasons and Receiver relations: add, edit, remove, and move up / down. The rider app, the Operations app and the Scan desk show them in that order (Self stays first, Other last).
- Franchises: any existing hub can be tagged as a franchise hub (Add franchise › "Tag an existing hub"), with its owner account (an existing user or a new one) and commission. From then on it works as a franchise: its riders are franchise riders (tagged so in Riders and the rider app), only for its parcels; other hubs, operations managers included, can't assign them. New hubs can still be opened as before.
- Franchise hubs in the Operations app: the franchise's account signs in and gets a smaller app: receive, receive & assign its own riders, deliver or record a failed delivery itself without a rider (proof by photo or signature; the COD is its cash), a rider's returns and cash taken together, its riders (add), its cash and deposits to a Delivery Fast hub. Delivered parcels' cash shows at once as cash to deposit.
- Scan desk › Receive & assign rider (new; also in the Operations app): choose the rider and scan. A parcel not received yet (in transit to the hub, a drop-off, back from a rider) is received and given to the rider in one scan; scanning it for another rider moves it to them.
- Failed deliveries: the rider chooses "Try again" or "Return to sender"; the parcel stays with the rider until the hub scans it in (Receive entry, or Receive from rider in the app; the rider doesn't scan). The hub follows the rider's choice or changes it (deliver again / return); "Return to sender" puts it on the returns list.
- Parcel queue: filter by merchant type (Banking & Financial, E-commerce, customers) and merchant.
- Fix: parcels booked with the old "Same day" service (API integrations, older forms) are timed same day again by the SLA (since 1.30.0 they got the Express time); the price is unchanged.
- Rider app 1.4.0: fail reasons from Operational settings, Try again / Return to sender, an optional "Receive from hub" scan, franchise rider tag. Operations app 1.2.0: Receive & assign rider, Receive from rider (with the next step), the reasons from Operational settings, and the franchise mode. Download them from the website.

## 1.30.0 — 2026-11-11
- Product categories (Super admin › Operational settings › Product categories): products are listed under categories, one list for Banking & Financial and one for Customer & E-commerce. A new catalog replaces the old product list: Banking & Financial 7 categories, 42 products (cards & PIN, cheque books, financial instruments, statements, account & loan documents, corporate & trade documents, banking devices); Customer & E-commerce 9 categories, 85 products for Bangladesh online shops.
- Each category's SMS, email and push switches decide where its parcels' messages go: a channel that is off sends nothing for those parcels, whatever the booking ticked. (The product's own "Send SMS & email" switch and Service plans › Messages are gone.)
- Priorities (Operational settings › Priorities): a tag on each parcel, no charge. Banking & Financial: General (default), Security; Customer & E-commerce: Online Product (default), Fragile. Chosen in New order, the merchant booking form, the Excel template's Priority column and the import window; All parcels and the other lists filter by priority.
- Delivery types (Operational settings › Delivery types): Regular, Express, 4 Hour Delivery and Same Day Delivery for every category; the super admin adds, renames, orders, deactivates or deletes them and chooses which categories get each. Each type's + charge is set per package in Service plans & pricing (Express keeps its ৳40). Any delivery type on any route (Express is no longer limited to the same district).
- The Banking & Financial services On-demand, B2B Document, Trade Service Document and Corporate Urgent Document are removed.
- Excel import: the template has Category and Priority columns and "Service" is now "Delivery type"; the import window can set the delivery type, category and priority for every row. Scan with phone (Claude) reads them from the label too.
- Products: Add / Edit picks the category; the list shows and filters by it; Export Excel has a Category column.

## 1.29.1 — 2026-11-10
- Banking & Financial comes first in the category dropdowns, and is chosen when they open: New order "Booking for", Excel import "Category", Scan with phone, Invite a merchant and Rider earning plans. The parcel type filter and the Print menu list it first too (the filter still starts at "All parcel types").

## 1.29.0 — 2026-11-10
- Super admin › Operational settings › Scan with phone usage: how many label photos were scanned (by day and in any period), how many Claude read and how many the local reader did, the fields found, the time each took and Claude's estimated cost (in total, per photo and per model), with the full scan log and Export.
- Scan balance (same page): turn on "Limit scans" and add scans or set the balance (e.g. 50). Each photo a phone sends takes 1; at 0 the phone can't send more until scans are added. The phone and the Operations console show the scans left. Off (the default) means no limit. Every change is in the audit log.

## 1.28.0 — 2026-11-10
- Scan with phone: take a photo and it is sent at once, with no crop / turn step and no waiting; several photos upload together, and the next one can be taken straight away. The computer reads several photos at the same time and the Operations console fills each row as it is read.
- Scan with phone can be read by Claude (server setting SCAN_READER=claude with an Anthropic API key): Claude (Haiku 5.5 by default, the lowest cost; SCAN_CLAUDE_MODEL can choose a stronger model) reads every field of the label from the photo (recipient, phone, address, district and thana, product, COD, weight, service, order ID, note; sender and pickup for customer parcels), each checked for its form and matched to the place list. Without it (or if a call fails) the current reader is used.

## 1.27.0 — 2026-11-10
- Excel import (merchant panel and Operations console): choose a Service and, for E-commerce and customer parcels, a Product type (Regular, Document, Books) in the import window. The choice replaces the file's values on every row and the price follows; "From the file" keeps each row's own. The preview and Import history show the choice.
- Excel import, "Messages to send": Select all and Unselect all buttons.

## 1.26.2 — 2026-11-10
- 4 invoices per A4 page has its own, fuller layout (8 per page stays the compact slip): barcode with the cash-to-collect (or service) box, sender and recipient with phones and hubs, the shipment details, the price lines and totals, "Received by" lines with a signature line, and the tracking QR.
- Invoices no longer print the parcel status (it changes after printing); the A4 invoice heading shows the service and delivery type instead.

## 1.26.1 — 2026-11-10
- Invoices: "Received at hub" shows when the parcel was created while it has not reached a hub yet (instead of "—").
- 8 invoices per A4 page: the "Received by (Name) / Relation / Date / Identification" lines are always printed; before, they were left out when the parcel details ran long.

## 1.26.0 — 2026-11-10
- Printed invoices (A4, 4 / 8 per page, POS) and shipment labels now follow the parcel line. E-commerce and customer parcels show COD, weight, product and product type (Regular / Document / Books); Banking & Financial documents show the service box, document type and reference instead, with no COD or weight.
- Every invoice and label shows "Received at hub" (when the parcel first reached a hub) and a "Received by" block to fill in on delivery: Name, Relation, Date, Identification (and Signature on A4 invoices).

## 1.25.2 — 2026-11-10
- Operations console: after an import, and on each import in Import history, "Print…" offers every print format of the parcel lists (all / e-commerce / document / customer invoices on A4, 4 or 8 invoices per A4 page, POS 80 mm invoice, shipment labels, the order / shipment list) for the parcels that import created, instead of labels only.

## 1.25.1 — 2026-11-10
- Operations console: Import history on New orders and All parcels now lists every import (Customer parcel, E-commerce and Banking & Financial), each marked with its kind. Before, it showed only E-commerce imports, so a Customer or Banking & Financial import seemed to disappear when the history was opened again.

## 1.25.0 — 2026-11-10
- Super admin › merchants › Manage › "Addresses, pickup and serving hub" › Change: edit a merchant's business and pickup addresses, pickup contact, pickup time and handover, and choose its hub. A chosen hub stays when the address or the network changes ("chosen by a super admin"); Automatic follows the pickup zone as before.
- Excel import: choosing the merchant (Operations console) preselects the merchant's hub as the drop-off hub; the merchant panel already uses it.

## 1.24.0 — 2026-11-09
- Excel imports: the customer / recipient phone is no longer always required. A row without it is created as "Needs info" (completed before delivery, like a missing address). Super admins can make it required per template in Import Template settings; then a row without it is not created.

## 1.23.6 — 2026-11-09
- "Log in as" (Operations console) and "View as" (Admin users & roles › Support access) open the merchant's new panel as that merchant again, instead of "No merchant workspace". The new panels show the support bar ("Viewing as … · ends in … min · End"); End or the time running out closes the tab, and your own sign-in stays.

## 1.23.5 — 2026-11-09
- First-page figures show 0 (not "—") while they load.

## 1.23.4 — 2026-11-09
- The first-page figures show their value straight away again, without counting up; the pages still open as fast as in 1.23.3.

## 1.23.3 — 2026-11-09
- The first page of each new panel opens faster: its figures start loading as soon as you are signed in, the page shows without waiting for extra code, and the count-up takes 0.6 seconds instead of 0.9.

## 1.23.2 — 2026-11-09
- First-page figures show 0 while they load instead of "—", so counting starts the moment the page opens.

## 1.23.1 — 2026-11-09
- Signing out of the new panels (super admin, Operations console, merchant panel) goes straight to the website's sign-in page; the panel's own sign-in form no longer shows on the way.

## 1.23.0 — 2026-11-09
- The figures on the first page of the super admin panel (Platform overview), the Operations console (Today) and the merchant panel (Overview) now count up from 0 to their value when the page opens, and roll to the new value when it changes.

## 1.22.1 — 2026-11-09
- The menu links between the panels are now "Open admin console ↗" (in the Operations console) and "Open operations console ↗" (in the super admin panel).

## 1.22.0 — 2026-11-09
- Super admins now use the new super admin panel: signing in, notifications and every link to the old panel open the same page there. The classic panel is no longer in its menu.
- New super admin panel: the large icons in the notes at the top of Registrations, Admin users & roles and Import Template settings are the normal size again; "Open courier operations console ↗" in the menu is smaller.

## 1.21.0 — 2026-11-08
- New super admin panel (preview) at /admin: every page of the classic panel rebuilt on the same data and rules — Platform overview, Registrations and approvals (review, approve, reject, ask for information, KYC, invitations), E-commerce and Banking & Financial merchants, Franchises, Service plans & pricing (packages, price preview, merchants, simulator, messages, Hub Pickup), Rider earning plans, Platform activity, Audit & security log, Admin users & roles (approvals, permissions, custom roles, support access, two-step verification), every notification setting, Push notifications, Website & branding, Return reasons, Receiver relations, Products, Invoice settings, Import Template settings, Address, Hubs & zones, Integration settings and the System guide. The classic panel stays where it is; "Open the new super admin panel" in its menu opens the new one.

## 1.20.0 — 2026-11-08
- E-commerce merchants now use the new merchant panel too, with every page of their classic panel: New / All orders (COD amount, product and payment filters, POS invoices), Create order (cash on delivery, weight, open box, paste a message), Excel import, Customers, Products, Balance (COD ready to pay, with riders, settlements and paid history), the payout account in Settings, and the rest. Signing in and every link to the old panel open the new one; the classic panel stays one click away ("Classic panel" in the menu).

## 1.19.1 — 2026-11-08
- New merchant panel: "Import batch" is now "Import Excel", with "Import history" beside it, on Overview, New requests and All requests.

## 1.19.0 — 2026-11-08
- Banking & Financial merchants now open the new merchant panel: signing in, notifications and every link to the old panel go to the same page there. The classic panel stays one click away ("Classic panel" in the menu) and keeps opening on reload; "Open the new merchant panel" in its menu goes back.

## 1.18.0 — 2026-11-08
- New Banking & Financial merchant panel (preview) at /merchant: every page of the classic panel rebuilt on the same data and rules — Overview, New / All requests (filters, Excel export, printing), the request details panel, New delivery request (paste a message, services, pickup time, live price), Excel import, Returns, Pickup requests and recurring pickups, Recipients & branches, Product catalogue, Balance (bills, payments, "I've paid", statement), Reports, API & Webhooks, Services & pricing, Settings (corporate account and address, team, verification, notifications), Support and Notifications, and the account verification screen. The classic panel stays available from the menu.

## 1.17.1 — 2026-11-08
- New Operations console: Parcel queue (its tasks, groups, lists, Excel and menu count) follows the period chosen in the top bar too; scanning a parcel still works whatever its age.
- New Operations console: the period choice is now first in the top bar, before Share files.

## 1.17.0 — 2026-11-08
- New Operations console: a period in the top bar (Last 30 days, 60 days, 90 days, 6 months, 1 year, All time) sets which parcels every list and menu count shows, by booking date. It opens on Last 30 days and remembers your choice; searching by ID still finds older parcels.
- New Operations console: "Open super admin console ↗" and "Get the apps" now sit at the end of the menu and scroll with it; clicking your name asks "Sign out?" first, as in the super admin panel.

## 1.16.3 — 2026-11-08
- Super admins: two-step verification can be paused for now (server setting SUPER_ADMIN_MFA=off). Super admins then sign in without a code; when it is turned back on, the same authenticator app works again.

## 1.16.2 — 2026-11-08
- New Operations console: signing out opens the website's sign-in page, as the classic console did.

## 1.16.1 — 2026-11-08
- New Operations console: "Get the apps" (Merchant, Rider and Operations apps) is back at the bottom of the menu, and super admins have "Super admin panel" there too, always in sight.

## 1.16.0 — 2026-11-08
- Operations staff now open the new Operations console: signing in, notifications and every link to the Operations console go to the same page there.
- The classic console stays one click away ("Classic console" in the menu) and keeps opening on reload; "Open the new Operations console" in its menu goes back.

## 1.15.1 — 2026-11-08
- New Operations console: buttons no longer keep spinning while the window they opened is up.
- New Operations console: the menu keeps its place when you open a page, Support tickets and Notifications included.
- New Operations console: long dropdowns (hubs, riders, merchants, zones…) have a search box, also inside pop-up windows, where they now open properly.
- New Operations console: printing opens the same "Preparing…" page and PDF viewer with a Download button as the classic console, and every dropdown has the new look.
- New Operations console: bigger close (×) buttons on every pop-up window, a styled "Choose file" button, and form fields that keep their normal height.

## 1.15.0 — 2026-11-08
- New Operations console at /ops: every page is rebuilt, including Scan desk, Parcel queue, Transfers, Returns, Scheduled pickups, Hub desk › End of day, Accounts, Reports, Riders, Merchants, CN stock, Settings, Support tickets and Notifications.
- New Operations console: New order and walk-in booking, Excel import and bulk updates, Scan with phone, Suggest riders, Share files, Phone scanner, Log in as, two-step verification and the system guide work there too. The classic console stays available from the menu.

## 1.14.0 — 2026-11-08
- New Operations console (preview) at /ops: Today, New orders, All parcels, Problems, Pickup, Delivery (map and route planner), Hub desk › At my hub, Transfers › On the road and the parcel details panel, on the same data and rules. Tabs not rebuilt yet open in the classic console.

## 1.13.1 — 2026-11-07
- Merchant, Rider and Operations apps: new versions (1.4.1, 1.3.1, 1.1.1) that connect to deliveryfast.com.bd. Install the new APK over the old app, then sign in with your Delivery Fast account.

## 1.13.0 — 2026-11-07
- Super admin › Hubs: each hub can have an in-charge name and phone, both optional, shown in the hub list.

## 1.12.0 — 2026-11-07
- Delivery Fast: a new name and logo everywhere, on the website, panels, documents, emails and the browser tab icon.

## 1.11.4 — 2026-11-07
- Installation: the API can be set to accept connections only from the same server.

## 1.11.3 — 2026-11-06
- Website: Terms, Privacy and About open at once, and the other pages open sooner.
- Website: visitors no longer download the panels on every page. Only the sign-in page does that, after it has opened, so panels still open quickly after signing in.

## 1.11.2 — 2026-11-06
- E-commerce and Banking & Financial merchant panels: text typed into an order, such as a customer name, is always shown as plain text and can never run as code.

## 1.11.1 — 2026-11-06
- All panels: more empty space around the page content, on the left and right most of all.
- All panels: the buttons beside a page title, such as on New orders and All parcels, sit at the top right again.
- Merchant panels on smaller screens: long tables scroll sideways instead of being cut off.
- Support on smaller screens: the ticket list sits above the conversation, so the page no longer runs off the side.

## 1.11.0 — 2026-11-06
- The new look is now everywhere: Courier Operations, Super admin, Rider, Franchise, application pages and the phone scanner pages, with the same fonts, colours, icons, menu, cards, tables and forms as the merchant panels. Everything works as before.
- Courier Operations on smaller screens: Share files and Phone scanner in the top bar show as icons, so the bar fits the screen.

## 1.10.0 — 2026-11-06
- E-commerce and Banking & Financial merchant panels: a new look, with new fonts, colours, icons, menu, cards, tables and forms. Everything works as before.

## 1.9.0 — 2026-11-06
- All panels: menu items are now links, so right click › Open in new tab, Ctrl+click and middle click open them in a new tab.

## 1.8.1 — 2026-11-06
- Super admin menu: Integration settings now comes just before System guide.

## 1.8.0 — 2026-11-06
- Operational settings › Products: click the Product column to sort by name, A to Z or Z to A. Export follows the same order.

## 1.7.1 — 2026-11-06
- Operational settings › Products: the Cancel button in the add and edit product dialog works, and Escape closes it.

## 1.7.0 — 2026-11-06
- Super admin: Website settings and Branding & company are now one page, Website & branding, in tabs: Company & branding, Signups & booking, About Us, Privacy Policy, Terms of Service and FAQs.
- Super admin: the Firebase push connection moved to Integration settings. Push notifications keeps sending messages and their history.
- Super admin › Audit & security log: numbered pages of 20 rows, over the whole log rather than the latest 100, and the search covers every entry.

## 1.6.0 — 2026-11-06
- Operational settings › Products: search, status filter, numbered pages, Excel export and editing a product's name and type. Messages are no longer set here; Service plans does that, package by package.
- Super admin › Rider earning plans: a new layout. Choose a delivery type, see each plan on a card, and work in tabs: Earning plans, Rider assignments (with search) and Rider location.
- Super admin › Address, Return reasons and Receiver relations now use the full width of the page.
- Super admin menu: Monitoring now comes above Platform control.

## 1.5.0 — 2026-11-06
- Super admin › Service plans & pricing: a new layout. Choose Customer, E-commerce or Banking & Financial, see the plan at a glance, and work in tabs: Packages, Merchants, Price simulator, Messages and Hub Pickup.
- Editing a package now has its own page, with Details, Services and Prices, a live price preview beside the form, and Save always in reach. Merchants can be searched.

## 1.4.1 — 2026-11-06
- Super admin: products moved to Operational settings › Products, by merchant type, where you add, deactivate and delete them. Service plans keeps only "Products with messages".

## 1.4.0 — 2026-11-05
- Super admin: new Website settings. Turn each sign-up (merchant, rider, franchise, customer) and "Send a parcel" on or off, and edit About Us, Privacy Policy, Terms of Service and FAQs.
- Website: the home page and content pages open from a cache, and what you save in Super admin shows at once. The login page and every panel load faster.
- New SMS: the recipient gets a message with the tracking link when the parcel reaches its first hub, with its own on/off switch and template in Parcel notifications.
- Super admin menu: new Notification settings, Integration settings, Operational settings, Location settings and Monitoring. "SMS, Email & Push" and "Shared catalogs & locations" are now split across these; nothing was removed. Excel Import settings is now Import Template settings.
- Service plans › Products: choose all the products that send messages in one field, with search and select all.
- Long tables in the Merchant, Courier Operations and Super admin panels now have numbered pages.

## 1.3.1 — 2026-11-05
- Courier Operations: every button that takes time now shows a loading spinner until the work is done, and can't be clicked twice meanwhile.
- Collect from hub: a live parcel update no longer clears the collection code or the ID photo while you are handing a parcel over.

## 1.3.0 — 2026-11-05
- Merchant panels: new menus "New orders" and "All orders" (Banking & Financial: "New requests" and "All requests") replace Orders and Shipments / Delivery requests and Delivery tracking.
- Merchant lists: numbered pages and filters for your merchant type (status, dates, product, payment, document, branch, district) that cover all your orders.
- Merchant lists: Export gives an Excel file of what you filtered, with the columns for your merchant type and status and no internal data. Print covers what you filtered, and shows only the formats for your merchant type.
- Merchant panels › Reports: a new page with a period, headline numbers and the reports for your merchant type, on screen or in Excel. New reports: Failed deliveries, Payouts and Branch summary.
- Reports no longer show internal details, and charges and money reports are for merchant owners only.
- Buttons for bulk work (import, bulk update, assign, export, print) show a loading spinner while they work.
- Version and "What's new" now show only in the Super admin panel.
- Merchant panel › API & Webhooks: the OpenAPI reference link is removed.

## 1.2.0 — 2026-11-05
- Courier Operations › New orders › Bulk update: new "Receive at hub" action for drop-offs brought to a hub.
- All parcels: the list now has numbered pages with rows per page, and shows the last month unless you choose other dates.
- All parcels: new "Date field" filter, to filter by Pickup / created date or Status update date. The status filter now lists every status.
- All parcels: Export now gives an Excel file with every parcel you filtered, not only one page. It always has the first status date, reference no and recipient phone.
- All parcels › Export: filtering by Delivered adds delivery date, received by and relation; filtering by Returned adds return date and reason; choosing an E-commerce merchant or the E-commerce tab adds COD.

## 1.1.1 — 2026-10-30
- Courier Operations › Today: the stage cards show only their names (New orders, Pickup…), without the 1, 2, 3… numbers.

## 1.1.0 — 2026-10-30
- System guide: "Parcel lifecycle" replaces "Parcel statuses". It shows the First, Middle and Last mile in Bangla, who does each step (Rider App or Operations) and where.
- System guide: new "Notifications" tab in Bangla. It shows which SMS, email and push each panel and app gets at each step of the parcel.

## 1.0.0 — 2026-10-30
- Version number and "What's new" at the bottom of every panel.
- New name: Delivery Fast everywhere (screens, PDFs, documents, apps). Merchant webhooks now send X-DeliveryFast-* headers.
- Invoice settings moved to the Super admin panel, with a choice to show or hide the delivery charge on invoices.
- Notifications: push can be turned on or off for each parcel and account notification. Codes (sign-up, login) are never sent by push.
- Share files: a QR code and link let another device drop files into Courier Operations. They're deleted when the dialog closes.
- One page to download all three Android apps (/apps), linked from Courier Operations.
- "Install app" only in Courier Operations, on computers.
- Work queue refreshes on its own when parcels change on other pages.
- Apps: tapping a notification opens the parcel. Riders can deliver directly only parcels their own hub delivers. The Ops app's delivery entry form works again.
- System guide: removed the PP tracking ID entry.
