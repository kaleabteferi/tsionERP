import { Download, FileSpreadsheet, FileText, WifiOff } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { BASE_URL } from '../../api/client';
import { useConnectionStatus } from '../../context/ConnectionStatusContext';

const XLSX_EXPORTS = [
  { label: 'Supermarkets', path: '/export/supermarkets' },
  { label: 'Deliveries', path: '/export/deliveries' },
  { label: 'Receivables', path: '/export/receivables' },
];

const CSV_EXPORTS = [
  { label: 'Supermarkets', path: '/export/csv/supermarkets' },
  { label: 'Deliveries', path: '/export/csv/deliveries' },
  { label: 'Payments', path: '/export/csv/payments' },
  { label: 'Inventory log', path: '/export/csv/inventory_transactions' },
];

function ExportRow({ label, path, icon: Icon, disabled }: { label: string; path: string; icon: typeof FileText; disabled: boolean }) {
  return (
    <a
      href={disabled ? undefined : `${BASE_URL}${path}`}
      aria-disabled={disabled}
      className={`flex items-center justify-between px-3.5 py-3 border-b border-border-tertiary last:border-b-0 transition-colors ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-bg-secondary cursor-pointer'
      }`}
      onClick={(e) => { if (disabled) e.preventDefault(); }}
    >
      <div className="flex items-center gap-2.5">
        <Icon size={15} className="text-text-tertiary" />
        <span className="text-[13px] text-text-primary">{label}</span>
      </div>
      <Download size={15} className="text-text-tertiary" />
    </a>
  );
}

export function ExportPage() {
  const { isConnected } = useConnectionStatus();

  return (
    <div className="space-y-4 max-w-2xl">
      {!isConnected && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-warning-bg text-warning-text text-[12px] font-medium border border-warning-border/60">
          <WifiOff size={14} className="shrink-0" />
          Can't reach the server right now — exports are disabled until the connection is back.
        </div>
      )}

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Excel exports (.xlsx)</h2>
        <Card className="p-0 overflow-hidden">
          {XLSX_EXPORTS.map((e) => <ExportRow key={e.path} label={e.label} path={e.path} icon={FileSpreadsheet} disabled={!isConnected} />)}
        </Card>
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">CSV exports</h2>
        <Card className="p-0 overflow-hidden">
          {CSV_EXPORTS.map((e) => <ExportRow key={e.path} label={e.label} path={e.path} icon={FileText} disabled={!isConnected} />)}
        </Card>
      </div>
    </div>
  );
}
