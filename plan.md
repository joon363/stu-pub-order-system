You are an expert React and Tailwind CSS developer. I need you to build a complete "University Festival Pub Management System" with 4 distinct views. Please build this as a Single Page Application (SPA) with a navigation system or tabs to switch between the 4 views.

Use Lucide React for icons. Ensure all views share the same mock database state so that actions in one view reflect in others (e.g., adding an order updates the KDS, changing price in admin updates the display board).

1. SHARED MOCK DATABASE & STATE SCHEMA

Create a centralized state (using React Context or a complex useState at the top level) containing:

GlobalSettings: { isOrderingEnabled: boolean, isSaleOn: boolean }

Menu: Array of objects { id, name, countryCode (for flags), basePrice, currentPrice, minPrice, maxPrice, initialStock, remainingStock, isSoldOut, demandEma, lastPriceChange: 'up' | 'down' | 'none' }

Orders: Array of objects { id, tableNo, status: 'active' | 'completed', createdAt (timestamp), completedAt (timestamp), items: [{ menuId, quantity, remainingQuantity, name }] }

2. VIEW 1: USER ORDERING PAGE (Mobile First)

Design a mobile-sized, vertical web page (max-width: 400px, centered on desktop).

Theme: Modern, Light mode, Sky-blue color palette (bg-sky-50, text-sky-900, etc.).

Header: Reads the table number from a URL parameter (e.g., ?table_no=9). Display "Table 9" prominently.

Menu List: A scrollable list. Do NOT use food images. Layout: Left side shows a Country Flag emoji/icon and Menu Name. Right side shows the Price (slightly larger text).

Cart/Bottom Bar (Sticky): - ONLY visible if there are items in the cart.

Lists selected items: [Flag] [Name]   [-] [Count] [+].

Bottom row: "Total: X items, Y won" and a "Place Order" button.

Ordering Logic & Polling Simulation:

If a menu item's isSoldOut is true (from KDS/Admin), make it grayed out and unclickable.

If GlobalSettings.isOrderingEnabled is false, the order button is disabled.

Simulate a 1-minute polling interval to fetch the latest menu/order status.

When the "Place Order" button is clicked, simulate a server check: if an item just became sold out or ordering was disabled, show an alert ("Order unavailable or Item sold out") instead of succeeding, and refresh the menu data.

3. VIEW 2: KITCHEN DISPLAY SYSTEM (KDS)

Design a landscape dashboard for the kitchen.

Login: Requires a simple PIN/Password screen to access (mock this).

Layout: Sidebar on the left, Main content area on the right.

Sidebar: Two icons - "Home" (Active Orders) and "Archive" (Completed Orders).

Active Orders Grid (Home): Fill the screen with a 5 columns x 2 rows grid (max 10 orders visible). FIFO sorting.

Order Card UI:

Header: Shows "Table X - [Time Elapsed]".

Color Transition: The header background starts Green and gradually transitions to Red as the elapsed time approaches 20 minutes.

Body: List of ordered items and their remaining counts. Next to each item is a "Check/Done" button.

Interaction: Clicking the check button decreases the item's remaining count by 1. When it hits 0, the item text turns gray and moves to the bottom of the card's list.

Completion: When all items in a card reach 0, the card automatically disappears from the Home view and moves to the Archive. Calculate and save the total preparation time (e.g., "Took 14m 30s").

Archive View: Shows completed orders with their total prep time. Includes a "Restore" button to move an order back to the Home view.

4. VIEW 3: ADMIN PAGE

Design a data management dashboard (design can be simple and utilitarian, standard Tailwind tables).

Menu Management Table: Columns for Menu Name, Country, Price, Initial Stock, Remaining Stock, and an "Is Sold Out" toggle.

Global Controls: - A master toggle switch for "Enable/Disable All Orders".

A toggle for "Sale Mode On/Off" (affects display board pricing).

Ability to set Max Table Numbers.

Allow editing of prices and stock numbers. Changes here must immediately reflect in the User Page and Display Board.

5. VIEW 4: PUBLIC DISPLAY BOARD (Stock Market / Airport Theme)

Design a full-screen, landscape page meant for a large public monitor.

Theme: Dark mode, high contrast. Mix of an Airport Departure Board (for layout) and a Stock Market Ticker.

Content: List of Menu names and their Current Prices.

Price Indicators: Next to the price, show a Red Triangle pointing UP (▲) if the price increased, and a Blue Triangle pointing DOWN (▼) if the price decreased. (This is the Korean stock market color standard).

Dynamic Pricing Logic Simulation:
Implement a useEffect interval that simulates dynamic pricing based on the following exact math logic. Use the mock DB variables:

Variables per item: P_base, P_cur, P_min, P_max, S_init, S_rem, D(t) [current demand/orders], D_avg(t), sale_on (0 or 1).

Stock Ratio & Scarcity:
stock_ratio = S_rem / S_init
scarcity = 1 - stock_ratio

Demand EMA (Exponential Moving Average, α = 0.2):
D_avg(t) = α * D(t) + (1 - α) * D_avg(t-1)

Normalized Demand (assume D_max = 50 for simulation):
D_norm = D_avg / D_max

Score (weights: w_s = 0.6, w_d = 0.4):
score = (0.6 * scarcity) + (0.4 * D_norm)
score = Math.max(0, Math.min(score, 1)) // clamp(0, 1)

Target Price:
P_target_raw = P_min + score * (P_max - P_min)
P_target = (1 - sale_on) * P_target_raw + sale_on * P_min

100 Won Snap:
P_target = Math.round(P_target / 100) * 100

Hysteresis (θ = 50) & Step Limit (100):
Delta = P_target - P_cur
if (Math.abs(Delta) < 50) { P_next = P_cur; }
else if (Math.abs(Delta) >= 100) { P_next = P_cur + (Math.sign(Delta) * 100); }
else { P_next = P_cur; }

Update P_cur to P_next in the state, and trigger the Red/Blue triangles accordingly.

Please generate the complete React code for this system. Include a simple top-level navigation bar just for me to switch between these 4 views to test them.