from flask import Flask, render_template, request, jsonify
import sqlite3
from datetime import datetime

app = Flask(__name__)

def init_db():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS expenses
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  amount REAL NOT NULL,
                  category TEXT NOT NULL,
                  date TEXT NOT NULL,
                  description TEXT)''')
    
    c.execute('''CREATE TABLE IF NOT EXISTS budgets
                 (id INTEGER PRIMARY KEY AUTOINCREMENT,
                  category TEXT UNIQUE NOT NULL,
                  limit_amount REAL NOT NULL)''')
    conn.commit()
    conn.close()

init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('SELECT * FROM expenses ORDER BY date DESC')
    expenses = []
    for row in c.fetchall():
        expenses.append({
            'id': row[0],
            'amount': row[1],
            'category': row[2],
            'date': row[3],
            'description': row[4]
        })
    conn.close()
    return jsonify(expenses)

@app.route('/api/expenses', methods=['POST'])
def add_expense():
    data = request.json
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('INSERT INTO expenses (amount, category, date, description) VALUES (?, ?, ?, ?)',
              (data['amount'], data['category'], data['date'], data.get('description', '')))
    conn.commit()
    expense_id = c.lastrowid
    conn.close()
    return jsonify({'id': expense_id, 'message': 'Expense added successfully'})

@app.route('/api/expenses/<int:expense_id>', methods=['PUT'])
def update_expense(expense_id):
    data = request.json
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('UPDATE expenses SET amount=?, category=?, date=?, description=? WHERE id=?',
              (data['amount'], data['category'], data['date'], data.get('description', ''), expense_id))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Expense updated successfully'})

@app.route('/api/expenses/<int:expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('DELETE FROM expenses WHERE id=?', (expense_id,))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Expense deleted successfully'})

@app.route('/api/budgets', methods=['GET'])
def get_budgets():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('SELECT * FROM budgets')
    budgets = []
    for row in c.fetchall():
        budgets.append({
            'id': row[0],
            'category': row[1],
            'limit_amount': row[2]
        })
    conn.close()
    return jsonify(budgets)

@app.route('/api/budgets', methods=['POST'])
def set_budget():
    data = request.json
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    c.execute('INSERT OR REPLACE INTO budgets (category, limit_amount) VALUES (?, ?)',
              (data['category'], data['limit_amount']))
    conn.commit()
    conn.close()
    return jsonify({'message': 'Budget set successfully'})

@app.route('/api/stats', methods=['GET'])
def get_stats():
    conn = sqlite3.connect('database.db')
    c = conn.cursor()
    
    c.execute('SELECT SUM(amount) FROM expenses')
    total_expenses = c.fetchone()[0] or 0
    
    c.execute('SELECT category, SUM(amount) FROM expenses GROUP BY category')
    category_totals = {}
    for row in c.fetchall():
        category_totals[row[0]] = row[1]
    
    conn.close()
    return jsonify({
        'total_expenses': total_expenses,
        'category_totals': category_totals
    })

if __name__ == '__main__':
    app.run(debug=True)
