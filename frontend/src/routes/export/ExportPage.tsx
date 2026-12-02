import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { useToast } from '../../components/ui/Toast';
import { downloadExport } from '../../lib/openBlob';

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

// Files are built in the browser from the saved data, so exports work offline too.
function ExportRow({ label, path, icon: Icon }: { label: string; path: string; icon: typeof FileText }) {
  const { toast } = useToast();
  return (
    <button
      type="button"
      onClick={() => void downloadExport(path, toast)}
      className="w-full flex items-center justify-between px-3.5 py-3 border-b border-border-tertiary last:border-b-0 transition-colors hover:bg-bg-secondary cursor-pointer text-left"
    >
      <div className="flex items-center gap-2.5">
        <Icon size={15} className="text-text-tertiary" />
        <span className="text-[13px] text-text-primary">{label}</span>
      </div>
      <Download size={15} className="text-text-tertiary" />
    </button>
  );
}

export function ExportPage() {
  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Excel exports (.xlsx)</h2>
        <Card className="p-0 overflow-hidden">
          {XLSX_EXPORTS.map((e) => <ExportRow key={e.path} label={e.label} path={e.path} icon={FileSpreadsheet} />)}
        </Card>
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">CSV exports</h2>
        <Card className="p-0 overflow-hidden">
          {CSV_EXPORTS.map((e) => <ExportRow key={e.path} label={e.label} path={e.path} icon={FileText} />)}
        </Card>
      </div>
    </div>
  );
}
