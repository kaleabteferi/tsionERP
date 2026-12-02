import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import { AuthProvider } from './context/AuthContext';
import { ConnectionStatusProvider } from './context/ConnectionStatusContext';
import { ToastProvider } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { RequireAuth } from './components/layout/RequireAuth';
import { LoginPage } from './routes/auth/LoginPage';
import { OperationsDashboard } from './routes/dashboard/OperationsDashboard';
import { SupermarketsPage } from './routes/supermarkets/SupermarketsPage';
import { SupermarketDetailPage } from './routes/supermarkets/SupermarketDetailPage';
import { MapsPage } from './routes/maps/MapsPage';
import { InventoryPage } from './routes/inventory/InventoryPage';
import { DeliveriesPage } from './routes/deliveries/DeliveriesPage';
import { ReceivablesPage } from './routes/receivables/ReceivablesPage';
import { PaymentsPage } from './routes/payments/PaymentsPage';
import { DocumentsPage } from './routes/documents/DocumentsPage';
import { ExportPage } from './routes/export/ExportPage';
import { ReportsPage } from './routes/reports/ReportsPage';
import { CashRegisterManualPage } from './routes/manuals/CashRegisterManualPage';

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter basename="/tsionERP">
          <AuthProvider>
            <ConnectionStatusProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route
                  element={
                    <RequireAuth>
                      <AppShell />
                    </RequireAuth>
                  }
                >
                  <Route path="/" element={<OperationsDashboard />} />
                  <Route path="/supermarkets" element={<SupermarketsPage />} />
                  <Route path="/supermarkets/:id" element={<SupermarketDetailPage />} />
                  <Route path="/maps" element={<MapsPage />} />
                  <Route path="/inventory" element={<InventoryPage />} />
                  <Route path="/deliveries" element={<DeliveriesPage />} />
                  <Route path="/receivables" element={<ReceivablesPage />} />
                  <Route path="/payments" element={<PaymentsPage />} />
                  <Route path="/documents" element={<DocumentsPage />} />
                  <Route path="/manuals/cash-register" element={<CashRegisterManualPage />} />
                  <Route path="/export" element={<ExportPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                </Route>
              </Routes>
            </ConnectionStatusProvider>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
