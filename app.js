'use strict';

const STORAGE_KEY = 'gestion-finance-v1';

function normalizeAmount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const normalized = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (normalized === '') {
    return null;
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getTransactionEffect(transaction, accountId) {
  if (transaction.type === 'transfer') {
    const amount = Math.abs(transaction.amount);
    if (transaction.accountId === accountId) {
      return -amount;
    }
    if (transaction.destinationAccountId === accountId) {
      return amount;
    }
    return 0;
  }
  if (transaction.accountId !== accountId) {
    return 0;
  }
  return transaction.amount;
}

function getAccountBalance(account, transactions) {
  const transactionsTotal = transactions.reduce(
    (total, transaction) => total + getTransactionEffect(transaction, account.id),
    0
  );
  return roundMoney(account.initialBalance + transactionsTotal);
}

function getTotalBalance(accounts, transactions) {
  const total = accounts.reduce(
    (sum, account) => sum + getAccountBalance(account, transactions),
    0
  );
  return roundMoney(total);
}

function sortTransactions(transactions) {
  return [...transactions].sort((first, second) => {
    const dateOrder = String(second.date || '').localeCompare(String(first.date || ''));
    if (dateOrder !== 0) {
      return dateOrder;
    }
    return String(second.createdAt || '').localeCompare(String(first.createdAt || ''));
  });
}

function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
  }).format(value);
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}

function getToday() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function createInitialState() {
  return {
    accounts: [
      {
        id: 'compte-courant',
        name: 'Compte courant',
        initialBalance: 0
      }
    ],
    transactions: []
  };
}

function loadState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.accounts) || !Array.isArray(saved.transactions)) {
      return { accounts: [], transactions: [] };
    }
    return saved;
  } catch {
    return { accounts: [], transactions: [] };
  }
}

function initializeApp() {
  const state = loadState(window.localStorage);
  const elements = {
    totalBalance: document.getElementById('total-balance'),
    accountCount: document.getElementById('account-count'),
    transactionCount: document.getElementById('transaction-count'),
    accountForm: document.getElementById('account-form'),
    accountName: document.getElementById('account-name'),
    accountInitialBalance: document.getElementById('account-initial-balance'),
    accountList: document.getElementById('account-list'),
    accountsEmpty: document.getElementById('accounts-empty'),
    transactionForm: document.getElementById('transaction-form'),
    transactionType: document.getElementById('transaction-type'),
    transactionAccountLabel: document.getElementById('transaction-account-label'),
    transactionAccount: document.getElementById('transaction-account'),
    destinationField: document.getElementById('destination-account-field'),
    destinationAccount: document.getElementById('destination-account'),
    transactionDescription: document.getElementById('transaction-description'),
    transactionAmount: document.getElementById('transaction-amount'),
    transactionDate: document.getElementById('transaction-date'),
    transactionHint: document.getElementById('transaction-hint'),
    transactionSubmit: document.getElementById('transaction-submit'),
    transactionList: document.getElementById('transaction-list'),
    transactionsEmpty: document.getElementById('transactions-empty')
  };

  elements.transactionDate.value = getToday();

  function updateTransactionForm() {
    const isTransfer = elements.transactionType.value === 'transfer';
    const requiredAccounts = isTransfer ? 2 : 1;
    elements.destinationField.hidden = !isTransfer;
    elements.destinationAccount.required = isTransfer;
    elements.destinationAccount.disabled = !isTransfer || state.accounts.length === 0;
    elements.transactionAccountLabel.textContent = isTransfer ? 'Compte source' : 'Compte';
    elements.transactionSubmit.disabled = state.accounts.length < requiredAccounts;

    if (isTransfer && state.accounts.length < 2) {
      elements.transactionHint.textContent =
        'Ajoutez au moins deux comptes pour effectuer un virement.';
    } else if (isTransfer) {
      elements.transactionHint.textContent =
        'Saisissez un montant positif : il sera débité du compte source et crédité du compte destination.';
    } else if (elements.transactionType.value === 'income') {
      elements.transactionHint.textContent =
        'Saisissez un montant positif : il sera crédité du compte sélectionné.';
    } else {
      elements.transactionHint.textContent =
        'Saisissez un montant positif : il sera débité du compte sélectionné.';
    }
  }

  function saveAndRender() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    render();
  }

  function updateAccountSelect(select) {
    const selectedAccount = select.value;
    select.replaceChildren();

    if (state.accounts.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = 'Ajoutez d’abord un compte';
      select.append(option);
      select.disabled = true;
      return;
    }

    select.disabled = false;
    for (const account of state.accounts) {
      const option = document.createElement('option');
      option.value = account.id;
      option.textContent = account.name;
      select.append(option);
    }

    if (state.accounts.some((account) => account.id === selectedAccount)) {
      select.value = selectedAccount;
    }
  }

  function renderAccountOptions() {
    updateAccountSelect(elements.transactionAccount);
    updateAccountSelect(elements.destinationAccount);
    updateTransactionForm();
  }

  function createDeleteButton(label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'delete-button';
    button.textContent = label;
    button.addEventListener('click', onClick);
    return button;
  }

  function renderAccounts() {
    elements.accountList.replaceChildren();
    elements.accountsEmpty.hidden = state.accounts.length > 0;

    for (const account of state.accounts) {
      const balance = getAccountBalance(account, state.transactions);
      const item = document.createElement('li');
      item.className = 'item';

      const details = document.createElement('div');
      details.className = 'item-details';

      const name = document.createElement('strong');
      name.textContent = account.name;

      const amount = document.createElement('span');
      amount.className = `amount ${balance >= 0 ? 'positive' : 'negative'}`;
      amount.textContent = formatCurrency(balance);

      details.append(name, amount);

      const deleteButton = createDeleteButton('Supprimer', () => {
        const confirmed = window.confirm(
          `Supprimer le compte « ${account.name} » et toutes ses transactions ?`
        );
        if (!confirmed) {
          return;
        }
        state.accounts = state.accounts.filter((candidate) => candidate.id !== account.id);
        state.transactions = state.transactions.filter(
          (transaction) =>
            transaction.accountId !== account.id &&
            transaction.destinationAccountId !== account.id
        );
        saveAndRender();
      });

      item.append(details, deleteButton);
      elements.accountList.append(item);
    }
  }

  function renderTransactions() {
    const transactions = sortTransactions(state.transactions);
    elements.transactionList.replaceChildren();
    elements.transactionsEmpty.hidden = transactions.length > 0;

    for (const transaction of transactions) {
      const isTransfer = transaction.type === 'transfer';
      const account = state.accounts.find((candidate) => candidate.id === transaction.accountId);
      const destinationAccount = isTransfer
        ? state.accounts.find(
            (candidate) => candidate.id === transaction.destinationAccountId
          )
        : null;
      const item = document.createElement('li');
      item.className = 'item transaction-item';

      const details = document.createElement('div');
      details.className = 'item-details';

      const description = document.createElement('strong');
      description.textContent = transaction.description;

      const meta = document.createElement('span');
      meta.className = 'meta';

      const amount = document.createElement('span');

      if (isTransfer) {
        meta.textContent = `Virement · ${formatDate(transaction.date)} · ${
          account ? account.name : 'Compte supprimé'
        } → ${destinationAccount ? destinationAccount.name : 'Compte supprimé'}`;
        amount.className = 'amount transfer';
        amount.textContent = formatCurrency(transaction.amount);
      } else {
        meta.textContent = `${formatDate(transaction.date)} · ${
          account ? account.name : 'Compte supprimé'
        }`;
        amount.className = `amount ${transaction.amount >= 0 ? 'positive' : 'negative'}`;
        amount.textContent = `${transaction.amount > 0 ? '+' : ''}${formatCurrency(
          transaction.amount
        )}`;
      }

      details.append(description, meta);

      const deleteButton = createDeleteButton('Supprimer', () => {
        state.transactions = state.transactions.filter(
          (candidate) => candidate.id !== transaction.id
        );
        saveAndRender();
      });

      item.append(details, amount, deleteButton);
      elements.transactionList.append(item);
    }
  }

  function render() {
    elements.totalBalance.textContent = formatCurrency(
      getTotalBalance(state.accounts, state.transactions)
    );
    elements.accountCount.textContent = String(state.accounts.length);
    elements.transactionCount.textContent = String(state.transactions.length);
    renderAccountOptions();
    renderAccounts();
    renderTransactions();
  }

  elements.accountForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = elements.accountName.value.trim();
    const initialBalance = normalizeAmount(elements.accountInitialBalance.value);

    if (!name || initialBalance === null) {
      return;
    }

    state.accounts.push({
      id: createId(),
      name,
      initialBalance
    });
    elements.accountForm.reset();
    saveAndRender();
  });

  elements.transactionType.addEventListener('change', updateTransactionForm);

  elements.transactionForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const type = elements.transactionType.value;
    const accountId = elements.transactionAccount.value;
    const destinationAccountId = elements.destinationAccount.value;
    const description = elements.transactionDescription.value.trim();
    const amount = normalizeAmount(elements.transactionAmount.value);
    const date = elements.transactionDate.value;
    const accountExists = state.accounts.some((account) => account.id === accountId);
    const destinationExists = state.accounts.some(
      (account) => account.id === destinationAccountId
    );

    if (!accountExists || !description || amount === null || amount <= 0 || !date) {
      return;
    }

    if (type === 'transfer') {
      if (!destinationExists || destinationAccountId === accountId) {
        return;
      }
      state.transactions.push({
        id: createId(),
        type: 'transfer',
        accountId,
        destinationAccountId,
        description,
        amount,
        date,
        createdAt: new Date().toISOString()
      });
    } else {
      if (type !== 'expense' && type !== 'income') {
        return;
      }
      state.transactions.push({
        id: createId(),
        type,
        accountId,
        description,
        amount: type === 'expense' ? -amount : amount,
        date,
        createdAt: new Date().toISOString()
      });
    }

    elements.transactionDescription.value = '';
    elements.transactionAmount.value = '';
    elements.transactionDate.value = getToday();
    saveAndRender();
  });

  render();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeAmount,
    roundMoney,
    getAccountBalance,
    getTotalBalance,
    sortTransactions,
    loadState,
    STORAGE_KEY
  };
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', initializeApp);
}
