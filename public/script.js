let currentHoldings = [];

document.addEventListener('DOMContentLoaded', () => {
    let editingTicker = null;

    // THEME TOGGLE LOGIC
    const themeBtn = document.getElementById('theme-toggle');
    if (localStorage.getItem('theme') === 'light') {
        document.body.classList.add('light-mode');
        themeBtn.textContent = 'Dark Mode';
    } else {
        themeBtn.textContent = 'Light Mode';
    }

    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        if (document.body.classList.contains('light-mode')) {
            localStorage.setItem('theme', 'light');
            themeBtn.textContent = 'Dark Mode';
        } else {
            localStorage.setItem('theme', 'dark');
            themeBtn.textContent = 'Light Mode';
        }
    });

    // INITIALIZATION
    loadPortfolio();

    const sharesInput = document.getElementById('shares');
    const priceInput = document.getElementById('price');
    const valueDisplay = document.getElementById('live-value-display');

    window.updateLiveValue = function () {
        const shares = parseFloat(sharesInput.value) || 0;
        const price = parseFloat(priceInput.value) || 0;
        valueDisplay.textContent = `$${(shares * price).toFixed(2)}`;
    };

    sharesInput.addEventListener('input', updateLiveValue);
    priceInput.addEventListener('input', updateLiveValue);

    // Dynamically update the table's Target Value column as New Capital is typed
    document.getElementById('new-capital').addEventListener('input', renderPortfolioTable);

    // FORM HANDLERS
    document.getElementById('add-asset-form').addEventListener('submit', async (e) => {
        e.preventDefault();

        const assetData = {
            ticker: document.getElementById('ticker').value.toUpperCase(),
            shares: parseFloat(sharesInput.value),
            price: parseFloat(priceInput.value),
            target_percent: parseInt(document.getElementById('target').value)
        };

        const method = editingTicker ? 'PUT' : 'POST';
        const endpoint = editingTicker ? `/api/holdings/${editingTicker}` : '/api/holdings';

        try {
            const response = await fetch(endpoint, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(assetData)
            });

            if (response.ok) {
                resetForm();
                loadPortfolio();
            } else {
                const error = await response.json();
                alert(`Error: ${error.error}`);
            }
        } catch (err) {
            console.error('Failed to save asset:', err);
        }
    });

    document.getElementById('cancel-edit-btn').addEventListener('click', resetForm);

    function resetForm() {
        editingTicker = null;
        document.getElementById('add-asset-form').reset();
        document.getElementById('ticker').readOnly = false;
        document.getElementById('form-title').textContent = 'Add Asset & Target';
        document.getElementById('submit-btn').textContent = 'Add to Portfolio';
        document.getElementById('cancel-edit-btn').classList.add('hidden');
        valueDisplay.textContent = '$0.00';
    }

    window.editAsset = function (ticker, shares, price_cents, target_percent) {
        editingTicker = ticker;
        document.getElementById('ticker').value = ticker;
        document.getElementById('ticker').readOnly = true;
        document.getElementById('shares').value = shares;
        document.getElementById('price').value = (price_cents / 100).toFixed(2);
        document.getElementById('target').value = target_percent;

        document.getElementById('form-title').textContent = `Edit Asset: ${ticker}`;
        document.getElementById('submit-btn').textContent = 'Save Changes';
        document.getElementById('cancel-edit-btn').classList.remove('hidden');

        updateLiveValue();
        window.scrollTo(0, 0);
    };

    window.deleteAsset = async function (ticker) {
        if (!confirm(`Are you sure you want to delete ${ticker}?`)) return;

        try {
            const response = await fetch(`/api/holdings/${ticker}`, { method: 'DELETE' });
            if (response.ok) {
                if (editingTicker === ticker) resetForm();
                loadPortfolio();
            }
        } catch (err) {
            console.error('Failed to delete asset:', err);
        }
    };

    // REBALANCE HANDLER (WITH NEW CAPITAL)
    document.getElementById('rebalance-btn').addEventListener('click', async () => {
        const newCapital = parseFloat(document.getElementById('new-capital').value) || 0;

        try {
            const response = await fetch('/api/rebalance', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ new_capital: newCapital })
            });

            if (response.ok) {
                const results = await response.json();
                displayResults(results);
            } else {
                const error = await response.json();
                alert(`Cannot rebalance: ${error.error}`);
            }
        } catch (err) {
            console.error('Failed to calculate rebalance:', err);
        }
    });
});

async function loadPortfolio() {
    try {
        const response = await fetch('/api/holdings');
        currentHoldings = await response.json();
        renderPortfolioTable();
    } catch (err) {
        console.error('Failed to load portfolio:', err);
    }
}

function renderPortfolioTable() {
    const tbody = document.getElementById('portfolio-body');
    const footer = document.getElementById('portfolio-footer');
    tbody.innerHTML = '';

    const newCapitalCents = Math.round((parseFloat(document.getElementById('new-capital').value) || 0) * 100);

    let totalValueCents = 0;
    let totalTargetPct = 0;

    currentHoldings.forEach(asset => {
        totalValueCents += asset.current_value_cents;
        totalTargetPct += asset.target_percent;
    });

    const projectedTotalCents = totalValueCents + newCapitalCents;

    currentHoldings.forEach(asset => {
        const dynamicTargetCents = Math.round(projectedTotalCents * (asset.target_percent / 100));

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${asset.ticker}</strong></td>
            <td>${asset.shares.toFixed(3)}</td>
            <td>$${(asset.price_cents / 100).toFixed(2)}</td>
            <td>$${(asset.current_value_cents / 100).toFixed(2)}</td>
            <td style="color: #b3b3b3;">${asset.current_weight.toFixed(1)}%</td>
            <td><strong>${asset.target_percent}%</strong></td>
            <td style="color: var(--accent-color);">$${(dynamicTargetCents / 100).toFixed(2)}</td>
            <td>
                <button onclick="editAsset('${asset.ticker}', ${asset.shares}, ${asset.price_cents}, ${asset.target_percent})" style="padding: 0.25rem 0.5rem; font-size: 0.8rem; margin-right: 5px;">Edit</button>
                <button onclick="deleteAsset('${asset.ticker}')" style="padding: 0.25rem 0.5rem; font-size: 0.8rem; background-color: #f44336;">Delete</button>
            </td>
        `;
        tbody.appendChild(row);
    });

    if (currentHoldings.length > 0) {
        document.getElementById('total-value').textContent = `$${(totalValueCents / 100).toFixed(2)}`;
        const targetPctEl = document.getElementById('total-target-pct');
        targetPctEl.textContent = `${totalTargetPct}%`;
        targetPctEl.style.color = totalTargetPct === 100 ? '#4caf50' : '#f44336';
        footer.classList.remove('hidden');
    } else {
        footer.classList.add('hidden');
        document.getElementById('results-section').classList.add('hidden');
    }
}

function displayResults(data) {
    const section = document.getElementById('results-section');
    const container = document.getElementById('results-container');

    let html = `
        <div style="margin-bottom: 1rem; color: var(--text-secondary);">
            <p style="margin: 0;">Current Value: $${(data.current_total_value_cents / 100).toFixed(2)}</p>
            <p style="margin: 0;">New Capital: $${(data.new_capital_cents / 100).toFixed(2)}</p>
            <p style="margin: 5px 0 0 0; color: var(--text-primary);"><strong>Projected Total: $${(data.projected_total_value_cents / 100).toFixed(2)}</strong></p>
        </div>
        <hr style="border-color: var(--border-color); margin-bottom: 1rem;">
    `;

    data.actions.forEach(action => {
        const amount = (action.amount_cents / 100).toFixed(2);
        const targetVal = (action.target_value_cents / 100).toFixed(2);
        const color = action.type === 'BUY' ? '#4caf50' : (action.type === 'SELL' ? '#f44336' : 'var(--text-secondary)');

        html += `
            <div style="padding: 0.5rem 0; display: flex; justify-content: space-between; align-items: center;">
                <span style="color: ${color}; font-weight: bold;">${action.type} $${amount} of ${action.ticker}</span>
                <span style="color: var(--text-secondary); font-size: 0.9rem;">New Target: $${targetVal}</span>
            </div>
        `;
    });

    container.innerHTML = html;
    section.classList.remove('hidden');
}