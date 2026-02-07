# Phase 4 Status: Extract Budget Mini-App

**Date:** February 7, 2026
**Branch:** `feature/super-app-a`
**Status:** ⚠️  In Progress (80% complete)

---

## ✅ Completed Work

### 1. File Migration (56 files)
- ✅ Copied all budget code from `actual_mobile_b/lib/src/`
- ✅ Created proper directory structure matching clean architecture
  ```
  budget/lib/src/
  ├── config/
  │   ├── constants/      (storage_keys.dart with namespacing)
  │   └── router/         (app_router.dart)
  ├── data/               (13 files: datasources, models, repositories)
  ├── domain/             (14 files: entities, repositories, usecases)
  └── presentation/       (13 files: cubits, screens, widgets)
  ```

### 2. Import Updates
- ✅ Replaced all core imports: `../../core/` → `package:core/src/`
- ✅ Updated 20+ files to use core package for:
  - Network (DioClient)
  - Storage (LocalStorageService)
  - Theme (AppTheme, ThemeCubit)
  - Utils (Result, currency_formatter)
  - Exceptions (AppException, NetworkException)

### 3. Storage Namespacing
- ✅ Rewritten `StorageKeys` to use `StorageNamespace.budget`
- ✅ All keys now prefixed: `budget_server_url`, `budget_secure_auth_token`
- ✅ Prevents conflicts with shell and other mini-apps

### 4. Dependency Injection
- ✅ Created `injector.dart` with budget-specific DI setup
- ✅ Accepts `LocalStorageService` from shell
- ✅ Registers all repositories, use cases, and cubits

### 5. Test Setup
- ✅ Created `main_test.dart` for standalone testing
- ✅ Simulates shell injector
- ✅ Ready to run budget app independently

---

## ⚠️ Remaining Issues (31 errors)

### Critical Fixes Needed

**1. Router Generation (10 errors)**
- `app_router.gr.dart` has old imports to `package:actual_mobile_b`
- **Fix:** Delete `.gr.dart` file and regenerate:
  ```bash
  cd packages/mini_apps/budget
  flutter pub run build_runner build --delete-conflicting-outputs
  ```

**2. Duplicate LocalStorageService (1 error)**
- Budget has its own copy of `LocalStorageService`
- **Fix:** Delete `lib/src/data/datasources/local/local_storage_service.dart`
- Update imports in:
  - `actual_api_service.dart`
  - `auth_repository_impl.dart`
- Use: `import 'package:core/core.dart';` instead

**3. Screen Injector References (3 errors)**
- Screens call global `injector()` method that doesn't exist
- Files affected:
  - `accounts_screen.dart`
  - `budget_screen.dart`
  - `account_transactions_screen.dart`
- **Fix:** Pass cubits via constructor or use `GetIt.instance`

**4. QR Scanner API Changes (2 errors)**
- `mobile_scanner` package API changed
- `onDetect` parameter now required
- **Fix:** Update `qr_scanner_screen.dart` to match new API

**5. Unused Imports (3 warnings)**
- Minor cleanup needed in screen files

---

## 📊 Progress Summary

| Task | Status | Files |
|------|--------|-------|
| File Migration | ✅ Complete | 56/56 |
| Import Updates | ✅ Complete | 20+ files |
| Storage Namespacing | ✅ Complete | 1/1 |
| DI Setup | ✅ Complete | 1/1 |
| Router Updates | ⏳ Pending | 0/1 |
| Duplicate Cleanup | ⏳ Pending | 0/1 |
| Screen Fixes | ⏳ Pending | 0/3 |
| QR Scanner Fix | ⏳ Pending | 0/1 |

**Overall: 80% Complete**

---

## 🎯 Next Steps to Get Visual Output

### Option A: Quick Fix (30-60 minutes)
1. Fix the 4 critical issues above
2. Regenerate routes
3. Run `main_test.dart` standalone:
   ```bash
   cd packages/mini_apps/budget
   flutter run -t lib/main_test.dart -d "iPhone 16 Pro"
   ```
4. ✅ See budget app running!

### Option B: Full Mini-App Architecture (3-4 hours)
1. Complete Phase 4 fixes
2. Move to Phase 5: Build Shell
3. Implement MiniApp interface
4. Create shell with mini-app grid
5. ✅ See full super app with budget card!

---

## 💡 Recommendation

I recommend **Option A** for immediate visual feedback:
- Fastest path to working app
- You can test all budget functionality
- Validates architecture decisions
- Then we can refactor to full mini-app pattern

**Option B** gives you the complete architecture but takes longer.

---

## 🐛 Detailed Error List

```
31 issues found:

CRITICAL (must fix):
  ✗ 10x router imports (package:actual_mobile_b)
  ✗ 1x duplicate LocalStorageService type conflict
  ✗ 3x undefined injector() method
  ✗ 2x QR scanner API changes

WARNINGS (nice to fix):
  ⚠ 3x unused imports
  ⚠ 2x unused local variables

MINOR:
  • Various type mismatches (auto-fixed by router generation)
```

---

## 📝 Files Modified

- **New:** 53 files
- **Modified:** 3 files
- **Lines of code:** ~3,700 lines migrated

---

## Next Action

**What would you like to do?**

A) Fix remaining issues and run standalone budget app (fastest)
B) Continue with full mini-app architecture
C) Review specific errors in detail

Let me know and I'll proceed!
