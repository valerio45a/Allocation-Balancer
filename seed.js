// start server, run;
// node server.js
// reset database, run:
// node seed.js

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'db', 'allocation.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    // Clear existing records for a clean test state
    db.run('DELETE FROM Holdings');
    db.run('DELETE FROM Targets');

    // Insert fictional sample holdings (Total Current Value: $1,000.00)
    // Asset A: 6 shares @ $100.00 = $600.00 (60% current, 80% target)
    // Asset B: 8 shares @ $50.00  = $400.00 (40% current, 20% target)
    const holdings = [
        ['VOO', 6, 10000],
        ['BND', 8, 5000]
    ];

    const targets = [
        ['VOO', 80],
        ['BND', 20]
    ];

    const insertHolding = db.prepare('INSERT INTO Holdings (ticker, shares, price_cents) VALUES (?, ?, ?)');
    holdings.forEach(h => insertHolding.run(h));
    insertHolding.finalize();

    const insertTarget = db.prepare('INSERT INTO Targets (ticker, target_percent) VALUES (?, ?)');
    targets.forEach(t => insertTarget.run(t));
    insertTarget.finalize(() => {
        console.log('Database seeded with fictional sample data (VOO: $600, BND: $400).');
        db.close();
    });
});