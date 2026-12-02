const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse incoming JSON requests and serve frontend files
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize SQLite Database
const dbPath = path.join(__dirname, 'db', 'allocation.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error connecting to SQLite database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');

        // Create the necessary tables if they do not exist
        db.serialize(() => {
            db.run(`
                CREATE TABLE IF NOT EXISTS Holdings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ticker TEXT NOT NULL,
                    shares REAL NOT NULL,
                    price_cents INTEGER NOT NULL
                )
            `);

            db.run(`
                CREATE TABLE IF NOT EXISTS Targets (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    ticker TEXT NOT NULL UNIQUE,
                    target_percent INTEGER NOT NULL
                )
            `);
            console.log('Database tables verified.');
        });
    }
});

// Health check endpoint to verify the API is active
app.get('/api/health', (req, res) => {
    res.json({ message: 'Allocation Architect API is running!' });
});

// POST /api/holdings - Add a new asset to the database
app.post('/api/holdings', (req, res) => {
    const { ticker, shares, price, target_percent } = req.body;

    // Explicit validation that allows 0 as a valid boundary value
    if (
        !ticker ||
        ticker.trim() === '' ||
        isNaN(shares) ||
        isNaN(price) ||
        isNaN(target_percent) ||
        shares < 0 ||
        price < 0 ||
        target_percent < 0
    ) {
        return res.status(400).json({ error: 'Invalid input. Please provide valid non-negative values.' });
    }

    const cleanTicker = ticker.trim().toUpperCase();
    const price_cents = Math.round(price * 100);

    db.run(
        'INSERT INTO Holdings (ticker, shares, price_cents) VALUES (?, ?, ?)',
        [cleanTicker, shares, price_cents],
        function (err) {
            if (err) {
                console.error('Holdings insert error:', err.message);
                return res.status(500).json({ error: 'Database error while saving holding.' });
            }

            db.run(
                'INSERT OR REPLACE INTO Targets (ticker, target_percent) VALUES (?, ?)',
                [cleanTicker, target_percent],
                function (err2) {
                    if (err2) {
                        console.error('Targets insert error:', err2.message);
                        return res.status(500).json({ error: 'Database error while saving target.' });
                    }
                    res.status(201).json({ message: 'Asset successfully recorded.' });
                }
            );
        }
    );
});

// GET /api/holdings - Retrieve current portfolio, weights, and targets
app.get('/api/holdings', (req, res) => {
    const query = `
        SELECT h.ticker, h.shares, h.price_cents, t.target_percent 
        FROM Holdings h
        JOIN Targets t ON h.ticker = t.ticker
    `;

    db.all(query, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to retrieve portfolio data.' });
        }

        let total_value_cents = 0;
        rows.forEach(row => {
            total_value_cents += (row.shares * row.price_cents);
        });

        const enrichedRows = rows.map(row => {
            const current_value_cents = row.shares * row.price_cents;
            const current_weight = total_value_cents > 0 ? ((current_value_cents / total_value_cents) * 100) : 0;
            const target_value_cents = total_value_cents * (row.target_percent / 100);

            return {
                ticker: row.ticker,
                shares: row.shares,
                price_cents: row.price_cents,
                current_value_cents: Math.round(current_value_cents),
                current_weight: current_weight,
                target_percent: row.target_percent,
                target_value_cents: Math.round(target_value_cents)
            };
        });

        res.json(enrichedRows);
    });
});

// PUT /api/holdings/:ticker - Update an existing asset
app.put('/api/holdings/:ticker', (req, res) => {
    const ticker = req.params.ticker.toUpperCase();
    const { shares, price, target_percent } = req.body;

    if (
        isNaN(shares) ||
        isNaN(price) ||
        isNaN(target_percent) ||
        shares < 0 ||
        price < 0 ||
        target_percent < 0
    ) {
        return res.status(400).json({ error: 'Invalid input. Please provide valid non-negative values.' });
    }

    const price_cents = Math.round(price * 100);

    db.run(
        'UPDATE Holdings SET shares = ?, price_cents = ? WHERE ticker = ?',
        [shares, price_cents, ticker],
        function (err) {
            if (err) {
                console.error('Holdings update error:', err.message);
                return res.status(500).json({ error: 'Database error while updating holding.' });
            }

            db.run(
                'UPDATE Targets SET target_percent = ? WHERE ticker = ?',
                [target_percent, ticker],
                function (err2) {
                    if (err2) {
                        console.error('Targets update error:', err2.message);
                        return res.status(500).json({ error: 'Database error while updating target.' });
                    }
                    res.json({ message: 'Asset successfully updated.' });
                }
            );
        }
    );
});

// DELETE /api/holdings/:ticker - Delete an asset
app.delete('/api/holdings/:ticker', (req, res) => {
    const ticker = req.params.ticker.toUpperCase();

    db.run('DELETE FROM Holdings WHERE ticker = ?', [ticker], function (err) {
        if (err) {
            console.error('Holdings delete error:', err.message);
            return res.status(500).json({ error: 'Database error while deleting holding.' });
        }

        db.run('DELETE FROM Targets WHERE ticker = ?', [ticker], function (err2) {
            if (err2) {
                console.error('Targets delete error:', err2.message);
                return res.status(500).json({ error: 'Database error while deleting target.' });
            }
            res.json({ message: 'Asset successfully deleted.' });
        });
    });
});

// POST /api/rebalance - Execute the core financial calculation with optional New Capital
app.post('/api/rebalance', (req, res) => {
    const new_capital_cents = Math.round((parseFloat(req.body.new_capital) || 0) * 100);

    const query = `
        SELECT h.ticker, h.shares, h.price_cents, t.target_percent 
        FROM Holdings h
        JOIN Targets t ON h.ticker = t.ticker
    `;

    db.all(query, [], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to fetch data for rebalancing.' });
        }

        let total_percent = 0;
        let current_total_value_cents = 0;

        rows.forEach(row => {
            total_percent += row.target_percent;
            current_total_value_cents += Math.round(row.shares * row.price_cents);
        });

        if (total_percent !== 100) {
            return res.status(400).json({ error: `Target weights must equal exactly 100%. Current total: ${total_percent}%` });
        }

        const projected_total_value_cents = current_total_value_cents + new_capital_cents;
        const actions = [];

        rows.forEach(row => {
            const current_value_cents = Math.round(row.shares * row.price_cents);
            const target_value_cents = Math.round(projected_total_value_cents * (row.target_percent / 100));
            const difference_cents = target_value_cents - current_value_cents;

            let type = 'HOLD';
            if (difference_cents > 0) type = 'BUY';
            else if (difference_cents < 0) type = 'SELL';

            actions.push({
                ticker: row.ticker,
                type: type,
                amount_cents: Math.abs(difference_cents),
                target_value_cents: target_value_cents
            });
        });

        res.json({
            current_total_value_cents,
            projected_total_value_cents,
            new_capital_cents,
            actions
        });
    });
});

// Start the Express server
app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});