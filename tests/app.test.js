const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeAmount,
  roundMoney,
  getAccountBalance,
  getTotalBalance,
  sortTransactions,
  loadState
} = require('../app.js');

test('normalizeAmount accepte les nombres et les virgules françaises', () => {
  assert.equal(normalizeAmount('1 234,56'), 1234.56);
  assert.equal(normalizeAmount('-25.50'), -25.5);
  assert.equal(normalizeAmount(''), null);
  assert.equal(normalizeAmount('abc'), null);
});

test('roundMoney arrondit au centime', () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
});

test('getAccountBalance inclut uniquement les transactions du compte', () => {
  const account = { id: 'a', initialBalance: 100 };
  const transactions = [
    { accountId: 'a', amount: 50 },
    { accountId: 'a', amount: -30 },
    { accountId: 'b', amount: -999 }
  ];
  assert.equal(getAccountBalance(account, transactions), 120);
});

test('getTotalBalance additionne les soldes de tous les comptes', () => {
  const accounts = [
    { id: 'a', initialBalance: 100 },
    { id: 'b', initialBalance: -20 }
  ];
  const transactions = [
    { accountId: 'a', amount: 50 },
    { accountId: 'a', amount: -30 },
    { accountId: 'b', amount: -5 }
  ];
  assert.equal(getTotalBalance(accounts, transactions), 95);
});

test('sortTransactions trie par date puis par création', () => {
  const transactions = [
    { date: '2025-01-01', createdAt: '2025-01-01T10:00:00.000Z' },
    { date: '2025-03-01', createdAt: '2025-03-01T10:00:00.000Z' },
    { date: '2025-03-01', createdAt: '2025-03-01T12:00:00.000Z' }
  ];
  assert.deepEqual(
    sortTransactions(transactions).map((transaction) => transaction.createdAt),
    [
      '2025-03-01T12:00:00.000Z',
      '2025-03-01T10:00:00.000Z',
      '2025-01-01T10:00:00.000Z'
    ]
  );
});

test('loadState retourne un état vide si les données sont invalides', () => {
  const storage = { getItem: () => '{invalid' };
  assert.deepEqual(loadState(storage), { accounts: [], transactions: [] });
});
