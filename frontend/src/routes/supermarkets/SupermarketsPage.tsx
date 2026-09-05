import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Store, Trash2, Pencil } from 'lucide-react';
import { useDeleteSupermarket, useSupermarkets } from '../../hooks/useSupermarkets';
import { Input } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { fmtE, fmtN } from '../../lib/money';
import { creditStatus, creditStatusLabel } from '../../lib/creditStatus';
import { SupermarketFormModal } from './SupermarketFormModal';
import { ApiError } from '../../api/client';
import type { Supermarket } from '../../types/api';

const STATUS_TONE = { good: 'success', near: 'warning', over: 'danger' } as const;

export function SupermarketsPage() {
  const [search, setSearch] = useState('');
  const { data: supermarkets, isLoading } = useSupermarkets(search.trim() ? { search: search.trim() } : undefined);
  const deleteSm = useDeleteSupermarket();
  const { toast } = useToast();
  const [formTarget, setFormTarget] = useState<Supermarket | 'new' | null>(null);

  const rows = useMemo(() => supermarkets ?? [], [supermarkets]);

  async function onDelete(sm: Supermarket) {
    if (!window.confirm(`Delete ${sm.name}? This cannot be undone.`)) return;
    try {
      await deleteSm.mutateAsync(sm.id);
      toast('Supermarket deleted', 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not delete supermarket', 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-8" placeholder="Search by name, branch or TIN…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Button variant="primary" onClick={() => setFormTarget('new')}>
          <Plus size={15} /> Add supermarket
        </Button>
      </div>

      {isLoading ? (
        <Table>
          <Thead><tr><Th>Code</Th><Th>Name</Th><Th>Contact</Th><Th align="right">Credit limit</Th><Th align="right">Outstanding</Th><Th align="right">Consignment</Th><Th>Status</Th><Th></Th></tr></Thead>
          <tbody><SkeletonRows rows={6} cols={8} /></tbody>
        </Table>
      ) : !rows.length ? (
        <EmptyState icon={Store} title="No supermarkets yet" description="Add your first outlet to start tracking deliveries and credit." action={<Button variant="primary" onClick={() => setFormTarget('new')}>Add supermarket</Button>} />
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>Code</Th>
              <Th>Name</Th>
              <Th>TIN</Th>
              <Th>Contact</Th>
              <Th align="right">Credit limit</Th>
              <Th align="right">Outstanding</Th>
              <Th align="right">Consignment stock</Th>
              <Th>Status</Th>
              <Th></Th>
            </tr>
          </Thead>
          <tbody>
            {rows.map((s) => {
              const status = creditStatus(s.outstanding, s.credit_limit);
              return (
                <Tr key={s.id}>
                  <Td className="font-mono text-[11px] text-text-secondary">{s.code}</Td>
                  <Td>
                    <Link to={`/supermarkets/${s.id}`} className="font-medium text-text-primary hover:text-brand-700">{s.name}</Link>
                    {s.branch && <div className="text-[11px] text-text-tertiary">{s.branch}</div>}
                  </Td>
                  <Td className="text-text-secondary font-mono text-[11px]">{s.tin || '—'}</Td>
                  <Td className="text-text-secondary">
                    {s.contact_name || '—'}
                    {s.phone && <div className="text-[11px] text-text-tertiary">{s.phone}</div>}
                  </Td>
                  <Td numeric align="right">{fmtE(s.credit_limit)}</Td>
                  <Td numeric align="right" className="font-medium">{fmtE(s.outstanding)}</Td>
                  <Td numeric align="right">{fmtN(s.consignment_stock)} KG</Td>
                  <Td><Badge tone={STATUS_TONE[status]}>{creditStatusLabel(status)}</Badge></Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => setFormTarget(s)} aria-label="Edit" className="h-7 w-7 flex items-center justify-center rounded-md text-text-tertiary hover:bg-bg-secondary hover:text-text-primary">
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => onDelete(s)} aria-label="Delete" className="h-7 w-7 flex items-center justify-center rounded-md text-text-tertiary hover:bg-danger-bg hover:text-danger-text">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {formTarget && (
        <SupermarketFormModal
          sm={formTarget === 'new' ? undefined : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </div>
  );
}
