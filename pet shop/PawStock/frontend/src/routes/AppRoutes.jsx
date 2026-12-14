import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '@/layouts/AdminLayout';
import POSLayout from '@/layouts/POSLayout';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import LoginPage from '@/pages/auth/LoginPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import EmployeesPage from '@/pages/employees/EmployeesPage';
import SettingsPage from '@/pages/settings/SettingsPage';
import CategoriesPage from '@/pages/categories/CategoriesPage';
import BrandsPage from '@/pages/brands/BrandsPage';
import ProductsPage from '@/pages/products/ProductsPage';
import ProductFormPage from '@/pages/products/ProductFormPage';
import ProductDetailsPage from '@/pages/products/ProductDetailsPage';
import BarcodeManagementPage from '@/pages/barcode/BarcodeManagementPage';
import ModuleWorkspacePage from '@/components/common/ModuleWorkspacePage';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* POS Route */}
      <Route
        path="/pos"
        element={
          <ProtectedRoute requiredPermission="pos:access">
            <POSLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={
            <ModuleWorkspacePage
              title="POS Terminal"
              phase="Phase 4"
              description="Fast retail Point of Sale with USB & camera barcode scanning, FEFO batch deduction, split payments, and 80mm receipt printing."
            />
          }
        />
      </Route>

      {/* Protected Admin Shell */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Phase 2: Product & Barcode */}
        <Route path="products" element={<ProductsPage />} />
        <Route
          path="products/new"
          element={
            <ProtectedRoute requiredPermission="products:write">
              <ProductFormPage />
            </ProtectedRoute>
          }
        />
        <Route path="products/:id" element={<ProductDetailsPage />} />
        <Route
          path="products/:id/edit"
          element={
            <ProtectedRoute requiredPermission="products:write">
              <ProductFormPage />
            </ProtectedRoute>
          }
        />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="brands" element={<BrandsPage />} />
        <Route path="barcode" element={<BarcodeManagementPage />} />

        {/* Phase 3: Inventory & Purchasing */}
        <Route
          path="inventory"
          element={
            <ModuleWorkspacePage
              title="Inventory Overview"
              phase="Phase 3"
              description="Track batch-level stock quantities, valuation, adjustments, and physical stock counts."
            />
          }
        />
        <Route
          path="inventory/movements"
          element={
            <ModuleWorkspacePage
              title="Stock Movements"
              phase="Phase 3"
              description="Immutable stock ledger auditing every goods receipt, sale deduction, adjustment, and write-off."
            />
          }
        />
        <Route
          path="inventory/expiry"
          element={
            <ModuleWorkspacePage
              title="Expiry Management"
              phase="Phase 3"
              description="Monitor near-expiry (30/60/90 days) and expired batches with FEFO enforcement."
            />
          }
        />
        <Route
          path="suppliers"
          element={
            <ModuleWorkspacePage
              title="Suppliers"
              phase="Phase 3"
              description="Manage pet product suppliers, payment terms, statements, and balances."
            />
          }
        />
        <Route
          path="purchases"
          element={
            <ModuleWorkspacePage
              title="Purchase Orders"
              phase="Phase 3"
              description="Create, submit, and approve purchase orders without prematurely altering inventory."
            />
          }
        />
        <Route
          path="grn"
          element={
            <ModuleWorkspacePage
              title="Goods Receiving (GRN)"
              phase="Phase 3"
              description="Confirm physical deliveries, record batch numbers and expiry dates, and update sellable inventory."
            />
          }
        />
        <Route
          path="suppliers/payments"
          element={
            <ModuleWorkspacePage
              title="Supplier Payments"
              phase="Phase 3"
              description="Track supplier invoices, accounts payable, and settled vendor payments."
            />
          }
        />

        {/* Phase 4: Sales, Invoices, Returns, Customers */}
        <Route
          path="sales"
          element={
            <ModuleWorkspacePage
              title="Sales History"
              phase="Phase 4"
              description="Review POS and online sales transactions, held orders, and cashier shifts."
            />
          }
        />
        <Route
          path="invoices"
          element={
            <ModuleWorkspacePage
              title="Invoices"
              phase="Phase 4"
              description="Search, print, and export A4 PDF sales and purchase invoices."
            />
          }
        />
        <Route
          path="returns"
          element={
            <ModuleWorkspacePage
              title="Returns & Refunds"
              phase="Phase 4"
              description="Inspect returned items, approve refunds or exchanges, and protect sellable stock from damaged goods."
            />
          }
        />
        <Route
          path="customers"
          element={
            <ModuleWorkspacePage
              title="Customers"
              phase="Phase 4"
              description="Manage customer profiles, purchase history, loyalty points, and receivables."
            />
          }
        />

        {/* Phase 5: Finance */}
        <Route
          path="finance"
          element={
            <ModuleWorkspacePage
              title="Financial Dashboard"
              phase="Phase 5"
              description="Track LKR revenue, batch-level COGS, gross profit, operating expenses, and net operating profit."
            />
          }
        />
        <Route
          path="expenses"
          element={
            <ModuleWorkspacePage
              title="Expenses"
              phase="Phase 5"
              description="Record rent, utilities, salaries, transport, and upload expense receipts."
            />
          }
        />
        <Route
          path="payments"
          element={
            <ModuleWorkspacePage
              title="Payments"
              phase="Phase 5"
              description="Centralized cash, card, bank transfer, split payment, and PayHere transaction records."
            />
          }
        />
        <Route
          path="finance/profit-loss"
          element={
            <ModuleWorkspacePage
              title="Profit & Loss"
              phase="Phase 5"
              description="Accurate P&L statements derived from net sales, batch COGS, and operating expenses."
            />
          }
        />

        {/* Management */}
        <Route
          path="employees"
          element={
            <ProtectedRoute requiredPermission="employees:manage">
              <EmployeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="offers"
          element={
            <ModuleWorkspacePage
              title="Offers & Discounts"
              phase="Phase 7"
              description="Configure percentage, fixed, bundle, and Buy X Get Y promotions validated server-side."
            />
          }
        />
        <Route
          path="reports"
          element={
            <ModuleWorkspacePage
              title="Reports & Analytics"
              phase="Phase 6"
              description="Generate downloadable PDF and Excel sales, inventory, expiry, and financial reports."
            />
          }
        />
        <Route
          path="notifications"
          element={
            <ModuleWorkspacePage
              title="Notifications"
              phase="Phase 6"
              description="Real-time Socket.IO alerts and scheduled expiry/low-stock notifications."
            />
          }
        />
        <Route
          path="settings"
          element={
            <ProtectedRoute requiredPermission="settings:manage">
              <SettingsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
