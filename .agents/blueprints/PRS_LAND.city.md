# City Book: Pr's Land

Every district, building, floor, room, exhibit and robot. Part of the blueprint [`PRS_LAND.md`](PRS_LAND.md), which
holds the decisions and the systems. Facts come from [`.agents/knowledge/`](../knowledge/README.md).

## How to read it

- **The city data in `src/city/data/` is built from this book.** A test compares names, robots, greetings, floors, exhibit
  types, homes and next buildings, so change both together.
- **Home**: the projects whose main exhibition is in this building. Every approved project has exactly one home.
- **See also**: projects explained elsewhere. The robot points to them.
- **(L)** marks a **limited** project: only its name and a general description are shown. Its exhibit is a concept model
  of that description, labelled as such, with no internal design, screens, link or media.
- **Reception, showroom** is one room.
- **G** is the ground floor. Floor numbers are what the elevator shows.
- Exhibit types in *italics* are reusable; see [Exhibit types](#exhibit-types).

### What every building has

1. **Reception or showroom** on the ground floor: a desk, a directory of the floors, seating, and one large centrepiece
   that explains the building's field at a glance.
2. **Its own robot guide**, standing at the desk. It talks, describes the building, then walks with the visitor and
   describes every floor and project room.
3. **An elevator and a staircase** joining all its floors.
4. **At least one upper floor** with real content. There are no empty rooms and no "coming soon" doors.
5. **A way out that leads on**: at the exit, the robot suggests a next building with a related subject.

## Numbers

| Item | Value |
|---|---|
| City width | About 540 m; plaza radius 45 m, ring road at 130 m, district centres at 190 m |
| Sea | The shore is 457 m south of the plaza. The road to it is about 260 m long, the promenade 104 m wide, and visitors can swim 67 m out |
| Buildings | 24, each explorable |
| Floors | 82, of which 24 are receptions or showrooms |
| Rooms | 89, one of them outdoors: the test track |
| Robots | 24, one shared system |
| Floor height | 6 m on the ground floor, 4.5 m above |
| Footprint | 30 x 30 m for landmarks, about 22 x 18 m for the others |

Towers may carry a decorative crown above the top floor for the skyline. The elevator never lists it. Beyond the walkable
city, unnamed blocks form a distant skyline. They have no signs or doors, so nobody expects to enter them.

## Map

District centres, in metres from the plaza (x to the east, y to the north):

| District | Direction | Centre | Landmark |
|---|---|---|---|
| P. Pr's Plaza | centre | 0, 0 | Welcome Pavilion, on the south side of the plaza |
| A. Software Engineering | west | -190, 0 | Mobile Development Center |
| B. Enterprise Systems | east | 190, 0 | ERP & Odoo Tower |
| C. Artificial Intelligence | north-west | -95, 165 | Local AI Laboratory |
| D. Infrastructure | south-west | -95, -165 | Networking & Security Center |
| E. Career & Knowledge | south-east | 95, -165 | Professional Journey Center |
| F. Robotics & Embedded | north-east | 95, 165 | Robotics Workshop |

Neighbouring centres are 190 m apart, about half a minute at a run. Each district has a small square with its buildings
around it, a wide street to the plaza, and the ring road to its neighbours. The landmark stands at the end of the street, so
it is what a visitor sees first.

**The sea** lies in the south. Its road leaves the ring road between D and E, with signs at both crossings beside it. Nothing is
explained there: a round place where a car waits, a promenade with benches that look at the water, a beach, and a bay between two
capes. Hedges, rocks and buoys show where the land of the city ends. In a car it is the ninth place to choose.

---

## P. Pr's Plaza

### P1. Welcome Pavilion

**Robot: Pico**, host of the city. *"Welcome to Pr's Land. I'm Pico. Every building here holds real work by one developer,
AbdoPrDZ. Tell me what interests you and I'll show you the way, or just start walking."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, city model | A model of the whole city. Choosing a district lights the route to it | *Object with callouts* |
| 1 | First steps gallery, balcony | Who AbdoPrDZ is in one minute, how to move and talk to robots, and a view over the plaza | *Story wall* |

Home: none. See also: Mobile Development Center (A3); ERP & Odoo Tower (B1); Local AI Laboratory (C2); Networking &
Security Center (D1); Professional Journey Center (E1); Robotics Workshop (F1). Next: ERP & Odoo Tower, or Robotics
Workshop.

---

## A. Software Engineering

### A1. Backend Engineering Tower

**Robot: Route.** *"Everything you tap on a phone ends up in a place like this. I'm Route. Follow a request with me and see
who checks it, who answers it, and what it costs."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | The life of one request, from click to answer | *Flow line* |
| 1 | Stock Management System | Inventory, brands and orders with dashboards, in Laravel | *Screen*, *Story wall* |
| 2 | Rules and access | Who may do what: J-ERP checks permissions inside its data layer, OTACenter by domain | *Checkpoint* |
| 3 | More backends | Kaizen Exchange (L), Service Electronic (L), Transfer tracking (L) | *Story wall* |

Home: Stock Management System, Kaizen Exchange (L), Service Electronic (L), Transfer tracking (L). See also: J-ERP (B1);
OTACenter (A3). Next: Frontend Development Tower.

### A2. Frontend Development Tower

**Robot: Pixel.** *"I'm Pixel. People never see good code, they see this side of it. Let's take a screen apart, then turn it
around for an Arabic reader."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | One interface shown on a phone, a tablet and a wall | *Comparison* |
| 1 | Building a page | J-ERP pages are composed from parts such as table, form and field. The visitor snaps them together | *Switchboard* |
| 2 | Dashboards | The React dashboards of OTACenter and CodeSecretary | *Screen* |
| 3 | Three languages | Arabic, English and French. A lever flips the whole room from left-to-right to right-to-left | *Comparison* |

Home: none. See also: J-ERP (B1); OTACenter, 7isab (A3); CodeSecretary (E3). Next: Mobile Development Center.

### A3. Mobile Development Center (landmark)

**Robot: Swipe.** *"Hi, I'm Swipe. This tower is about the computer in your pocket: how apps are built, how they reach you,
and how a bad update can undo itself."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A wall of phones that reacts to the visitor walking past | *Object with callouts* |
| 1 | OTACenter | A control room for publishing apps to a private store, with access by domain and testers first | *Signature: update wall* |
| 2 | Update clients, OTAStore | `react-ota-client` and `expo-ota-client`. A broken update is sent on purpose, and the phones roll back. The store has a room of its own | *Signature: update wall*, *Screen* |
| 3 | 7isab | An offline, end-to-end encrypted app for prayers, tasks and a wallet, in three languages | *Screen*, *Story wall* |
| 4 | Android and chat | USSDCommand, and the Real-time Chat App with encrypted messages | *Flow line* |
| 5 | Apps for field teams | Assets Review App (L), Sale Order Preparation App (L) | *Story wall* |

Home: OTACenter, 7isab, USSDCommand, Real-time Chat App, Assets Review App (L), Sale Order Preparation App (L). See
also: ERP & Odoo Tower (B1); Professional Journey Center (E1). Next: Open Source House.

### A4. Open Source House

**Robot: Fork.** *"I'm Fork. Nothing in this house is locked. These packages were published so other developers can build
faster, and some of them continue work that others began."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | Packages on shelves. Picking one up shows what it does and how to install it | *Object with callouts* |
| 1 | Flutter packages | `pusher_client_socket`, `laravel_echo_null`, `storage_database`, `pusher_client_fixed` | *Code wall* |
| 2 | Servers and C++ | `fixed-laravel-echo-server`, `pusher_client_cpp`, and a wall that credits the original projects | *Code wall*, *Story wall* |

Home: Real-time and storage packages, pusher_client_cpp. See also: API & Integrations Building (B3). Next: API &
Integrations Building.

### A5. Software Architecture Building

**Robot: Layer.** *"I'm Layer. Good software has a shape, and here the walls are transparent so you can see it. On the top
floor I'll show you how I work, too."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A transparent building whose floors are the layers of an application | *Layer model* |
| 1 | Shapes | J-ERP's modules, LocalMind's one core with many front-ends, CodeSecretary's separate services | *Layer model* |
| 2 | Decisions | Five real choices and their reasons, one per wall | *Decision wall* |
| 3 | How this city works | Pr's Land explains itself: data, streaming, elevators, robots | *Layer model* |

The five decisions: synchronizing the database in one transaction and enforcing permissions in the data layer (J-ERP);
never letting AI set a duration (CodeSecretary); rolling back an update that fails to start (OTA clients); sending selected
context instead of the full history (LocalMind).

Home: none. See also: J-ERP (B1); LocalMind (C2); CodeSecretary (E3); OTACenter (A3). Next: Technical Library.

---

## B. Enterprise Systems

### B1. ERP & Odoo Tower (landmark, first complete building)

**Robot: Ledger.** *"Welcome to the ERP and Odoo Tower. I'm Ledger. Six floors, one idea: software that runs a whole
business. Shall I lead, or would you like to explore while I follow?"*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A small company in miniature. Selling one item moves stock, invoice and accounts together | *Flow line* |
| 1 | Odoo development | Custom work across Odoo versions 8 to 18, `odoo-command_line`, Small Odoo modules (L) | *Timeline*, *Story wall* |
| 2 | J-ERP: the idea, install a module, security | An open-source ERP framework. Installing a module makes its tables, menus and pages appear. The last room asks where permissions should live | *Layer model*, *Signature: module install*, *Decision wall* |
| 3 | Odoo Bridge (L) | A controlled crossing between apps and Odoo | *Checkpoint* (concept) |
| 4 | ALG-Mart (L) | A marketplace whose orders are handled by an ERP | *Flow line* (concept) |
| 5 | ERP in practice, viewing gallery | The business areas covered: accounting, inventory, purchasing, HR, point of sale, reporting. City view | *Switchboard* |

Home: J-ERP, odoo-command_line, Odoo Bridge (L), ALG-Mart (L), Small Odoo modules (L). See also: AI Engineering Center
(C1); Data Management Center (B4). Next: Business Automation Center.

### B2. Business Automation Center

**Robot: Relay.** *"I'm Relay. If someone types the same thing twice, I get nervous. In here, rules decide and data moves by
itself."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | One order copied by hand in five places, then the same order moving by itself | *Comparison* |
| 1 | Client Debt Limit | A rule engine for credit limits per client, company and zone. The visitor sets the limits and sends orders | *Checkpoint* |
| 2 | Systems that agree | E-commerce Bridge: products, orders and customers kept the same in Odoo and a Laravel shop. Odoo-Ecom (L) | *Flow line*, *Story wall* |

Home: Client Debt Limit, E-commerce Bridge, Odoo-Ecom (L). See also: Mobile Development Center (A3). Next: Data
Management Center.

### B3. API & Integrations Building

**Robot: Link.** *"I'm Link. Two systems rarely speak the same language, so someone has to translate. Let me introduce you
to the translators."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A hall of plugs and sockets. Only matching contracts connect | *Switchboard* |
| 1 | Clients for other systems | sawa9ly-api (L), Project Timeline (L), and what makes a good API | *Story wall* |
| 2 | Messages in real time | An event crosses server, channel and client: Laravel Echo, Socket.IO, Pusher, Redis | *Flow line* |

Home: sawa9ly-api (L), Project Timeline (L). See also: Real-time and storage packages (A4); ERP & Odoo Tower (B1). Next:
Intelligent Agents Center.

### B4. Data Management Center

**Robot: Index.** *"I'm Index. Every shelf in here has a place, and every place has a reason. Ask your data a question
upstairs and watch it answer with a spreadsheet."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A messy pile of papers becomes ordered records | *Comparison* |
| 1 | From records to answers | Odoo AI Spreadsheet Analytics: AI-generated spreadsheets, with control over who reaches which data | *Screen*, *Switchboard* |
| 2 | Keeping data safe | How J-ERP keeps drafts through a reload, saves parent and lines together, and refuses to delete a record in use | *Decision wall* |

Home: Odoo AI Spreadsheet Analytics. See also: J-ERP (B1); Database Center (D4). Next: AI Engineering Center.

---

## C. Artificial Intelligence

### C1. AI Engineering Center

**Robot: Vector.** *"I'm Vector. A language model can talk. An engineer makes it useful: give it tools, give it limits, and
check what it did."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | The loop behind an assistant: read, think, use a tool, answer | *Flow line* |
| 1 | Odoo AI Assistant | A chat assistant inside Odoo, from its first version to one that uses tools | *Screen*, *Timeline* |
| 2 | One interface, many models | OpenAI, Anthropic, Gemini or a local model behind the same switch, with the use of tokens measured | *Switchboard* |

Home: Odoo AI Assistant. See also: LocalMind (C2); Odoo AI Spreadsheet Analytics (B4). Next: Local AI Laboratory.

### C2. Local AI Laboratory (landmark)

**Robot: Token.** *"Welcome, I'm Token. No cloud up here: these models run on an ordinary processor. It is slower, it is
yours, and I'll show you exactly what it costs."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A computer working on its own, with the network cable unplugged | *Object with callouts* |
| 1 | LocalMind: one request | One request, step by step: question, memory, tool, approval, answer | *Signature: request walk* |
| 2 | LocalMind: memory and limits | What it remembers between chats, and which actions need permission | *Checkpoint* |
| 3 | Darija-LLM-Lab: the right dialect | Why most "Darija" data is not Algerian, and a filter that tells them apart | *Switchboard* |
| 4 | Darija-LLM-Lab: an honest failure | The first model repeated every question. The visitor finds out why. What training on a processor costs | *Decision wall* |

Labels: LocalMind's command line is built, its other interfaces are planned. Darija-LLM-Lab is research with no usable model
yet.

Home: LocalMind, Darija-LLM-Lab. See also: AI Engineering Center (C1). Next: Machine Learning & Vision Lab.

### C3. Machine Learning & Vision Lab

**Robot: Iris.** *"I'm Iris. To you this is a face. To a computer it is a grid of numbers. Let me show you how one becomes
the other. I use prepared pictures only, never your camera."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A picture that turns into numbers as the visitor walks closer | *Comparison* |
| 1 | Finding a face | Detection step by step on drawn or licensed faces | *Flow line* |
| 2 | Recognizing it | Training on samples, matching, and naming faces in an Arabic table | *Flow line*, *Story wall* |

The credit wall names Marcelo Rovai and Anirban Kar, whose code the 2019 scripts build on. Object
detection is left out for now; a floor can be added later.

Home: Face recognition. See also: Local AI Laboratory (C2). Next: Robotics Workshop.

### C4. Intelligent Agents Center

**Robot: Prompt.** *"I'm Prompt. An agent is only as good as its instructions, and I have plenty. On the second floor you can
read the rules that helped build this city."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A help desk where a question is sorted, answered or passed on | *Flow line* |
| 1 | IT-AI-Agent (L) | An assistant for IT support that works with a helpdesk | *Story wall* (concept) |
| 2 | ai-skills | Working rules for AI coding agents, with the plan of this city as the example | *Decision wall* |

Home: IT-AI-Agent (L), ai-skills. See also: Local AI Laboratory (C2). Next: Technical Library.

---

## D. Infrastructure

### D1. Networking & Security Center (landmark)

**Robot: Cipher.** *"Identification, please. Only joking, I'm Cipher. This building is about one question: who is asking, and
should they get an answer?"*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A gate that opens only for the right pass | *Checkpoint* |
| 1 | Smart Proxy Pass (L) | Checking access before a request reaches the application | *Checkpoint* (concept) |
| 2 | Sessions and permissions | How J-ERP denies by default, stores sessions on the server and slows down password guessing | *Decision wall* |
| 3 | Locked end to end | 7isab encrypts on the phone, so the server only stores what it cannot read | *Flow line* |

Home: Smart Proxy Pass (L). See also: J-ERP (B1); 7isab (A3). Next: DevOps Tower.

### D2. DevOps Tower

**Robot: Patch.** *"I'm Patch. Writing code is half the job. The other half is getting it to people without waking anyone at
three in the morning."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A line from code to users, with a check at every station | *Flow line* |
| 1 | Checks before release | The tests of J-ERP, and CodeSecretary's checks on Linux, macOS and Windows | *Checkpoint* |
| 2 | Testers first | OTACenter sends a demo release to testers, then promotes the same build to everyone | *Flow line* |

Home: none. See also: OTACenter (A3); J-ERP (B1); CodeSecretary (E3). Next: Cloud & Containers Center.

### D3. Cloud & Containers Center

**Robot: Crate.** *"I'm Crate. Pack it once and it runs anywhere. Help me stack these in the right order, or nothing
starts."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A container yard in miniature | *Object with callouts* |
| 1 | Start the stack | The J-ERP setup: application, PostgreSQL and pgAdmin. The visitor starts them and sees who waits for whom | *Switchboard* |

Home: none. See also: J-ERP (B1); Mobile Development Center (A3). Next: Database Center.

### D4. Database Center

**Robot: Query.** *"I'm Query. I answer questions for a living, as long as you ask precisely. Mind the shelves, they
rearrange themselves."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A vault whose shelves are tables and whose drawers are rows | *Object with callouts* |
| 1 | PostgreSQL | J-ERP: one server, many databases, and a structure that updates itself in one transaction. CodeSecretary: rows kept apart per workspace | *Comparison* |
| 2 | Small and fast stores | `storage_database` for Flutter, SQLite in LocalMind and Beda3a, Redis for messages | *Story wall* |

Home: none. See also: J-ERP (B1); Real-time and storage packages (A4); LocalMind (C2); CodeSecretary (E3); Beda3a (E1).
Next: Networking & Security Center.

---

## E. Career & Knowledge

### E1. Professional Journey Center (landmark)

**Robot: Atlas.** *"I'm Atlas. This building is a timeline you can climb: the higher you go, the closer you get to today.
Take the stairs if you can, the years are written on them."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | 2019: a first GitHub account and the first freelance work | *Timeline* |
| 1 | 2019 to 2022 | First apps: Islamic-Chat, Wallet app, Factory-System-Lite | *Screen*, *Timeline* |
| 2 | 2023 to 2025 | Beda3a, the published packages, 20+ Odoo solutions as a freelancer | *Timeline* |
| 3 | 2025 to today | Software Engineer at SARL Broad Technology, OTACenter, and the open-source work of 2026 | *Timeline* |

Home: Islamic-Chat, Wallet app, Factory-System-Lite, Beda3a. See also: Autonomous Arduino car (F1); Face recognition
(C3); Real-time and storage packages (A4); OTACenter, 7isab (A3); J-ERP (B1); LocalMind, Darija-LLM-Lab (C2);
CodeSecretary (E3); ai-skills (C4). Next: Personal Profile Headquarters.

### E2. Education Building

**Robot: Byte.** *"I'm Byte. Everybody here is still learning, including me. These are practice projects, and I'm proud of
every one."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A path of steps, each one a skill | *Timeline* |
| 1 | From electricity to software | Baccalaureate in Electricity, then the Technician Superior diploma in Web and Mobile Development | *Story wall* |
| 2 | ALX learning projects | C, Python and the web, systems and DevOps. **Labelled as learning projects, not production** | *Code wall* |

Home: ALX learning projects. See also: Electronics Lab (F2). Next: Professional Journey Center.

### E3. Technical Library

**Robot: Page.** *"Quietly, please. I'm Page. Upstairs is a tool that remembers a developer's day without spying on it. The
clock on the wall is real, by the way."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, reading room | Shelves of short technical notes, and Digital-Clock showing the visitor's local time | *Object with callouts* |
| 1 | CodeSecretary | A day of raw events on one wall becomes a clean timeline on the other. In development | *Comparison* |
| 2 | Lessons learned | Short stories of mistakes and what they taught, taken from the projects | *Decision wall* |

Home: CodeSecretary, Digital-Clock. See also: Darija-LLM-Lab (C2); Autonomous Arduino car (F1). Next: Intelligent Agents
Center.

### E4. Personal Profile Headquarters

**Robot: Echo.** *"I'm Echo, and I speak for the person behind all this. Ask me who AbdoPrDZ is, what they do best, or how to
reach them."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | Portrait wall: name, titles, languages, where in the world | *Story wall* |
| 1 | Skills map | Every skill as a light. Touching one shows the projects that prove it | *Switchboard* |
| 2 | Contact office | Approved links, and the way to a conversation | *Story wall* |

Home: none. See also: Mobile Development Center (A3); ERP & Odoo Tower (B1); Local AI Laboratory (C2); Networking &
Security Center (D1); Professional Journey Center (E1); Robotics Workshop (F1). Next: Welcome Pavilion.

---

## F. Robotics & Embedded

### F1. Robotics Workshop (landmark)

**Robot: Servo.** *"A visitor! I'm Servo. My little cousin drives itself with one eye and no brain to speak of. Turn that knob
and see how close it dares to go."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom, door to the track | The car taken apart in the air, every part named | *Object with callouts* |
| Outside | Test track | A model car runs the 2019 logic. The visitor turns the knob, places walls and watches it choose a side. Servo speaks through a loudspeaker, and stays inside | *Signature: autonomous car* |
| 1 | How it sees | Sound out, echo back, distance. The servo sweeps left and right | *Flow line* |
| 2 | How it was built | Wiring table, the Arabic build guide, and the comparison in the code that does not do what it says | *Code wall*, *Story wall*, *Decision wall* |

Home: Autonomous Arduino car. See also: Electronics Lab (F2). Next: Electronics Lab.

### F2. Electronics Lab

**Robot: Ohm.** *"I'm Ohm. Before the software there was electricity. Careful with the coil, it remembers."*

| Floor | Rooms | What the visitor finds | Exhibit |
|---|---|---|---|
| G | Reception, showroom | A giant circuit the visitor can walk along: charges move on the wire, and columns show current and voltage | *Flow line*, whose stations are parts of a circuit |
| 1 | Circuits, and what comes next | RLC circuit tool (L). A shelf of subjects being learned: SCADA, OPC UA, Modbus TCP, **labelled as learning** | *Story wall* |

Home: RLC circuit tool (L). See also: Education Building (E2). Next: Education Building.

---

## Exhibit types

Eleven reusable types and four signature exhibits fill all 82 floors. A type is built once and configured by data.

| Type | What it does |
|---|---|
| *Story wall* | Text and pictures on large panels, readable from standing distance |
| *Screen* | A display with screenshots or short clips, moved through by hand. Until they exist, a finished panel: what the screen does, with a simple diagram |
| *Object with callouts* | A 3D object on a stand. Walking around it brings up labels |
| *Layer model* | A stack that opens to show its layers and what passes between them |
| *Flow line* | Something travels through stations. The visitor starts, pauses and follows it |
| *Switchboard* | Options to flip or combine, with a visible result |
| *Checkpoint* | Requests arrive, rules decide, some pass |
| *Comparison* | Before and after, or two versions side by side |
| *Timeline* | Dated points along a path |
| *Decision wall* | A question, the options, the choice and the reason |
| *Code wall* | A short, real code sample with highlighted lines |

| Signature exhibit | Where | Real basis |
|---|---|---|
| Module install | B1, floor 2 | J-ERP's module system |
| Update wall | A3, floors 1 and 2 | OTACenter and the clients' rollback |
| Request walk | C2, floor 1 | A recorded LocalMind run. Until one exists, its documented steps, labelled *simulation* |
| Autonomous car | F1, test track | The logic in the 2019 guide |

The files for every *Screen*, and for other places that can show one, are listed in
[`media/README.md`](../../media/README.md).

Every exhibit has a small plate saying what it is based on: *real data*, *recorded*, *simulation* or *concept*.
