let editingExpenseId = null;
let categoryChart = null;
let budgetChart = null;

document.getElementById('date').valueAsDate = new Date();

document.addEventListener('DOMContentLoaded', () => {
    loadExpenses();
    loadBudgets();
    loadStats();
});

document.getElementById('expenseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const amount = parseFloat(document.getElementById('amount').value);
    const category = document.getElementById('category').value;
    const date = document.getElementById('date').value;
    const description = document.getElementById('description').value;
    
    if (amount <= 0) {
        alert('Amount must be greater than 0');
        return;
    }
    
    if (!category) {
        alert('Please select a category');
        return;
    }
    
    if (!date) {
        alert('Please select a date');
        return;
    }
    
    const expenseData = { amount, category, date, description };
    
    try {
        if (editingExpenseId) {
            await updateExpense(editingExpenseId, expenseData);
            editingExpenseId = null;
            document.getElementById('cancelEdit').style.display = 'none';
        } else {
            await addExpense(expenseData);
        }
        
        document.getElementById('expenseForm').reset();
        document.getElementById('date').valueAsDate = new Date();
        loadExpenses();
        loadStats();
    } catch (error) {
        alert('Error saving expense: ' + error.message);
    }
});

document.getElementById('cancelEdit').addEventListener('click', () => {
    editingExpenseId = null;
    document.getElementById('expenseForm').reset();
    document.getElementById('date').valueAsDate = new Date();
    document.getElementById('cancelEdit').style.display = 'none';
});

document.getElementById('budgetForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const category = document.getElementById('budgetCategory').value;
    const limit_amount = parseFloat(document.getElementById('budgetLimit').value);
    
    if (limit_amount <= 0) {
        alert('Budget limit must be greater than 0');
        return;
    }
    
    try {
        await setBudget({ category, limit_amount });
        document.getElementById('budgetForm').reset();
        loadBudgets();
        loadStats();
    } catch (error) {
        alert('Error setting budget: ' + error.message);
    }
});

async function addExpense(data) {
    const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}

async function updateExpense(id, data) {
    const response = await fetch(`/api/expenses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}

async function deleteExpense(id) {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    
    const response = await fetch(`/api/expenses/${id}`, {
        method: 'DELETE'
    });
    await response.json();
    loadExpenses();
    loadStats();
}

async function loadExpenses() {
    const response = await fetch('/api/expenses');
    const expenses = await response.json();
    
    const tbody = document.getElementById('expenseTableBody');
    tbody.innerHTML = '';
    
    expenses.forEach(expense => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td>${expense.date}</td>
            <td>${expense.category}</td>
            <td>${expense.description || '-'}</td>
            <td>$${expense.amount.toFixed(2)}</td>
            <td>
                <button class="btn btn-edit" onclick="editExpense(${expense.id}, '${expense.category}', ${expense.amount}, '${expense.date}', '${expense.description || ''}')">Edit</button>
                <button class="btn btn-delete" onclick="deleteExpense(${expense.id})">Delete</button>
            </td>
        `;
    });
}

function editExpense(id, category, amount, date, description) {
    editingExpenseId = id;
    document.getElementById('amount').value = amount;
    document.getElementById('category').value = category;
    document.getElementById('date').value = date;
    document.getElementById('description').value = description;
    document.getElementById('cancelEdit').style.display = 'inline-block';
    window.scrollTo(0, 0);
}

async function setBudget(data) {
    const response = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}

async function loadBudgets() {
    const response = await fetch('/api/budgets');
    const budgets = await response.json();
    
    const budgetList = document.getElementById('budgetList');
    budgetList.innerHTML = '';
    
    const stats = await fetch('/api/stats').then(r => r.json());
    
    budgets.forEach(budget => {
        const spent = stats.category_totals[budget.category] || 0;
        const percentage = (spent / budget.limit_amount) * 100;
        
        const item = document.createElement('div');
        item.className = 'budget-item';
        item.innerHTML = `
            <div style="flex: 1;">
                <strong>${budget.category}</strong>
                <div>$${spent.toFixed(2)} / $${budget.limit_amount.toFixed(2)}</div>
                <div class="budget-progress">
                    <div class="budget-progress-bar ${percentage > 100 ? 'over-budget' : ''}" 
                         style="width: ${Math.min(percentage, 100)}%"></div>
                </div>
            </div>
        `;
        budgetList.appendChild(item);
    });
}

async function loadStats() {
    const expensesResponse = await fetch('/api/expenses');
    const expenses = await expensesResponse.json();
    
    const statsResponse = await fetch('/api/stats');
    const stats = await statsResponse.json();
    
    document.getElementById('totalExpenses').textContent = `$${stats.total_expenses.toFixed(2)}`;
    document.getElementById('totalCount').textContent = expenses.length;
    
    const average = expenses.length > 0 ? stats.total_expenses / expenses.length : 0;
    document.getElementById('averageExpense').textContent = `$${average.toFixed(2)}`;
    
    updateCategoryChart(stats.category_totals);
    updateBudgetChart(stats.category_totals);
}

function updateCategoryChart(categoryTotals) {
    const ctx = document.getElementById('categoryChart');
    
    if (categoryChart) {
        categoryChart.destroy();
    }
    
    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals);
    
    categoryChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                    '#9966FF', '#FF9F40', '#FF6384'
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
}

async function updateBudgetChart(categoryTotals) {
    const budgetsResponse = await fetch('/api/budgets');
    const budgets = await budgetsResponse.json();
    
    const ctx = document.getElementById('budgetChart');
    
    if (budgetChart) {
        budgetChart.destroy();
    }
    
    const categories = budgets.map(b => b.category);
    const limits = budgets.map(b => b.limit_amount);
    const actuals = budgets.map(b => categoryTotals[b.category] || 0);
    
    budgetChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories,
            datasets: [
                {
                    label: 'Budget Limit',
                    data: limits,
                    backgroundColor: '#36A2EB'
                },
                {
                    label: 'Actual Spending',
                    data: actuals,
                    backgroundColor: '#FF6384'
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'bottom' }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}
