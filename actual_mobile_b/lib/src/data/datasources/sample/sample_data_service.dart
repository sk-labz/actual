import '../../models/account_model.dart';
import '../../models/budget_model.dart';
import '../../models/category_group_model.dart';
import '../../models/category_model.dart';
import '../../models/payee_model.dart';
import '../../models/transaction_model.dart';

class SampleDataService {
  bool useSampleData;

  SampleDataService({this.useSampleData = true});

  // ── Budgets ──

  static const budgets = [
    BudgetModel(
      id: 'budget-1',
      name: 'Personal Budget',
      cloudFileId: 'cloud-file-1',
    ),
    BudgetModel(
      id: 'budget-2',
      name: 'Business Budget',
      cloudFileId: 'cloud-file-2',
    ),
  ];

  BudgetModel? getBudgetById(String id) {
    try {
      return budgets.firstWhere((b) => b.id == id);
    } catch (_) {
      return null;
    }
  }

  // ── Accounts ──

  static const accounts = [
    AccountModel(
      id: 'acct-checking',
      name: 'Checking',
      offbudget: 0,
      closed: 0,
      sortOrder: 0,
      balanceCurrent: 285040, // $2,850.40
    ),
    AccountModel(
      id: 'acct-savings',
      name: 'Savings',
      offbudget: 0,
      closed: 0,
      sortOrder: 1,
      balanceCurrent: 1050000, // $10,500.00
    ),
    AccountModel(
      id: 'acct-credit-card',
      name: 'Credit Card',
      offbudget: 0,
      closed: 0,
      sortOrder: 2,
      balanceCurrent: -42350, // -$423.50
    ),
  ];

  AccountModel? getAccountById(String id) {
    try {
      return accounts.firstWhere((a) => a.id == id);
    } catch (_) {
      return null;
    }
  }

  // ── Category Groups & Categories ──

  static const categories = [
    // Essentials
    CategoryModel(id: 'cat-rent', name: 'Rent', group: 'grp-essentials', sortOrder: 0),
    CategoryModel(id: 'cat-groceries', name: 'Groceries', group: 'grp-essentials', sortOrder: 1),
    CategoryModel(id: 'cat-utilities', name: 'Utilities', group: 'grp-essentials', sortOrder: 2),
    // Lifestyle
    CategoryModel(id: 'cat-dining', name: 'Dining Out', group: 'grp-lifestyle', sortOrder: 0),
    CategoryModel(id: 'cat-entertainment', name: 'Entertainment', group: 'grp-lifestyle', sortOrder: 1),
    CategoryModel(id: 'cat-shopping', name: 'Shopping', group: 'grp-lifestyle', sortOrder: 2),
    // Income
    CategoryModel(id: 'cat-salary', name: 'Salary', isIncome: true, group: 'grp-income', sortOrder: 0),
    CategoryModel(id: 'cat-freelance', name: 'Freelance', isIncome: true, group: 'grp-income', sortOrder: 1),
    CategoryModel(id: 'cat-interest', name: 'Interest', isIncome: true, group: 'grp-income', sortOrder: 2),
  ];

  static const categoryGroups = [
    CategoryGroupModel(
      id: 'grp-essentials',
      name: 'Essentials',
      sortOrder: 0,
      categories: [
        CategoryModel(id: 'cat-rent', name: 'Rent', group: 'grp-essentials', sortOrder: 0),
        CategoryModel(id: 'cat-groceries', name: 'Groceries', group: 'grp-essentials', sortOrder: 1),
        CategoryModel(id: 'cat-utilities', name: 'Utilities', group: 'grp-essentials', sortOrder: 2),
      ],
    ),
    CategoryGroupModel(
      id: 'grp-lifestyle',
      name: 'Lifestyle',
      sortOrder: 1,
      categories: [
        CategoryModel(id: 'cat-dining', name: 'Dining Out', group: 'grp-lifestyle', sortOrder: 0),
        CategoryModel(id: 'cat-entertainment', name: 'Entertainment', group: 'grp-lifestyle', sortOrder: 1),
        CategoryModel(id: 'cat-shopping', name: 'Shopping', group: 'grp-lifestyle', sortOrder: 2),
      ],
    ),
    CategoryGroupModel(
      id: 'grp-income',
      name: 'Income',
      isIncome: true,
      sortOrder: 2,
      categories: [
        CategoryModel(id: 'cat-salary', name: 'Salary', isIncome: true, group: 'grp-income', sortOrder: 0),
        CategoryModel(id: 'cat-freelance', name: 'Freelance', isIncome: true, group: 'grp-income', sortOrder: 1),
        CategoryModel(id: 'cat-interest', name: 'Interest', isIncome: true, group: 'grp-income', sortOrder: 2),
      ],
    ),
  ];

  // ── Payees ──

  static const payees = [
    PayeeModel(id: 'payee-employer', name: 'Acme Corp', favorite: true),
    PayeeModel(id: 'payee-landlord', name: 'Property Management LLC'),
    PayeeModel(id: 'payee-grocery-store', name: 'Whole Foods'),
    PayeeModel(id: 'payee-electric', name: 'City Electric'),
    PayeeModel(id: 'payee-restaurant', name: 'Olive Garden'),
    PayeeModel(id: 'payee-streaming', name: 'Netflix'),
    PayeeModel(id: 'payee-amazon', name: 'Amazon'),
    PayeeModel(id: 'payee-gas', name: 'Shell Gas'),
    PayeeModel(id: 'payee-freelance-client', name: 'Freelance Client'),
    PayeeModel(
      id: 'payee-transfer',
      name: 'Transfer: Savings',
      transferAcct: 'acct-savings',
    ),
  ];

  // ── Transactions ──

  static const transactions = [
    // January 2025 — Income
    TransactionModel(
      id: 'txn-01',
      account: 'acct-checking',
      amount: 450000, // $4,500.00
      date: '2025-01-15',
      category: 'cat-salary',
      payee: 'payee-employer',
      notes: 'January salary',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-02',
      account: 'acct-checking',
      amount: 75000, // $750.00
      date: '2025-01-20',
      category: 'cat-freelance',
      payee: 'payee-freelance-client',
      notes: 'Website project',
      cleared: true,
    ),
    // January 2025 — Expenses (Checking)
    TransactionModel(
      id: 'txn-03',
      account: 'acct-checking',
      amount: -150000, // -$1,500.00
      date: '2025-01-01',
      category: 'cat-rent',
      payee: 'payee-landlord',
      notes: 'January rent',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-04',
      account: 'acct-checking',
      amount: -8520, // -$85.20
      date: '2025-01-05',
      category: 'cat-groceries',
      payee: 'payee-grocery-store',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-05',
      account: 'acct-checking',
      amount: -12450, // -$124.50
      date: '2025-01-10',
      category: 'cat-utilities',
      payee: 'payee-electric',
      cleared: true,
    ),
    // January 2025 — Transfer to savings
    TransactionModel(
      id: 'txn-06',
      account: 'acct-checking',
      amount: -50000, // -$500.00
      date: '2025-01-16',
      payee: 'payee-transfer',
      notes: 'Monthly savings',
      transferId: 'txn-07',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-07',
      account: 'acct-savings',
      amount: 50000, // $500.00
      date: '2025-01-16',
      payee: 'payee-transfer',
      transferId: 'txn-06',
      cleared: true,
    ),
    // January 2025 — Credit card expenses
    TransactionModel(
      id: 'txn-08',
      account: 'acct-credit-card',
      amount: -4580, // -$45.80
      date: '2025-01-08',
      category: 'cat-dining',
      payee: 'payee-restaurant',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-09',
      account: 'acct-credit-card',
      amount: -1599, // -$15.99
      date: '2025-01-12',
      category: 'cat-entertainment',
      payee: 'payee-streaming',
      notes: 'Monthly subscription',
      cleared: true,
    ),
    // February 2025 — Income
    TransactionModel(
      id: 'txn-10',
      account: 'acct-checking',
      amount: 450000, // $4,500.00
      date: '2025-02-15',
      category: 'cat-salary',
      payee: 'payee-employer',
      notes: 'February salary',
      cleared: true,
    ),
    // February 2025 — Expenses
    TransactionModel(
      id: 'txn-11',
      account: 'acct-checking',
      amount: -150000, // -$1,500.00
      date: '2025-02-01',
      category: 'cat-rent',
      payee: 'payee-landlord',
      notes: 'February rent',
      cleared: true,
    ),
    TransactionModel(
      id: 'txn-12',
      account: 'acct-checking',
      amount: -9730, // -$97.30
      date: '2025-02-04',
      category: 'cat-groceries',
      payee: 'payee-grocery-store',
      cleared: false,
    ),
    TransactionModel(
      id: 'txn-13',
      account: 'acct-checking',
      amount: -4200, // -$42.00
      date: '2025-02-07',
      category: 'cat-gas',
      payee: 'payee-gas',
    ),
    TransactionModel(
      id: 'txn-14',
      account: 'acct-credit-card',
      amount: -8990, // -$89.90
      date: '2025-02-03',
      category: 'cat-shopping',
      payee: 'payee-amazon',
      notes: 'Kitchen supplies',
    ),
    TransactionModel(
      id: 'txn-15',
      account: 'acct-credit-card',
      amount: -3250, // -$32.50
      date: '2025-02-10',
      category: 'cat-dining',
      payee: 'payee-restaurant',
    ),
    // February 2025 — Savings interest
    TransactionModel(
      id: 'txn-16',
      account: 'acct-savings',
      amount: 2150, // $21.50
      date: '2025-02-28',
      category: 'cat-interest',
      notes: 'Monthly interest',
      cleared: true,
    ),
    // Split transaction example
    TransactionModel(
      id: 'txn-17',
      account: 'acct-checking',
      amount: -15000, // -$150.00
      date: '2025-02-14',
      payee: 'payee-amazon',
      notes: 'Multiple items',
      isParent: true,
      cleared: true,
      subtransactions: [
        TransactionModel(
          id: 'txn-17-sub1',
          account: 'acct-checking',
          amount: -9500, // -$95.00
          date: '2025-02-14',
          category: 'cat-shopping',
          parentId: 'txn-17',
          isChild: true,
        ),
        TransactionModel(
          id: 'txn-17-sub2',
          account: 'acct-checking',
          amount: -5500, // -$55.00
          date: '2025-02-14',
          category: 'cat-entertainment',
          parentId: 'txn-17',
          isChild: true,
        ),
      ],
    ),
    // Uncleared future transaction
    TransactionModel(
      id: 'txn-18',
      account: 'acct-checking',
      amount: -11500, // -$115.00
      date: '2025-02-20',
      category: 'cat-utilities',
      payee: 'payee-electric',
      notes: 'February electric bill',
    ),
  ];

  List<TransactionModel> getTransactionsByAccount(String accountId) {
    return transactions.where((t) => t.account == accountId).toList();
  }

  TransactionModel? getTransactionById(String id) {
    try {
      return transactions.firstWhere((t) => t.id == id);
    } catch (_) {
      return null;
    }
  }

  List<TransactionModel> getFilteredTransactions({
    String? accountId,
    String? startDate,
    String? endDate,
  }) {
    return transactions.where((t) {
      if (accountId != null && t.account != accountId) return false;
      if (startDate != null && t.date.compareTo(startDate) < 0) return false;
      if (endDate != null && t.date.compareTo(endDate) > 0) return false;
      return true;
    }).toList();
  }
}
