import { Fragment, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Store, Trash2, Pencil } from 'lucide-react';
import { useDeleteSupermarket, useRenameSupermarketGroup, useSupermarkets } from '../../hooks/useSupermarkets';
import { FormField, Input } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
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

function RenameSupermarket({ group, onClose }: { group: { id: string; name: string }; onClose: () => void }) {
  const [name, setName] = useState(group.name);
  const rename = useRenameSupermarketGroup();
  const { toast } = useToast();
  async function submit(e: FormEvent) {
    e.preventDefault();
    try { await rename.mutateAsync({ id: group.id, name: name.trim() }); toast('Supermarket renamed', 'success'); onClose(); }
    catch (err) { toast(err instanceof ApiError ? err.message : 'Could not rename supermarket', 'error'); }
  }
  return <Modal title="Rename supermarket" onClose={onClose} size="sm"><form onSubmit={submit}><p className="mb-4 text-sm text-text-secondary">This changes the supermarket name for all its branches. Their stock, balances and histories stay separate.</p><FormField label="Supermarket name" required><Input required maxLength={150} value={name} onChange={e => setName(e.target.value)}/></FormField><div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={rename.isPending} disabled={!name.trim()}>Save name</Button></div></form></Modal>;
}

export function SupermarketsPage() {
  const [search, setSearch] = useState('');
  const { data: supermarkets, isLoading } = useSupermarkets(search.trim() ? { search: search.trim() } : undefined);
  const deleteSm = useDeleteSupermarket();
  const { toast } = useToast();
  const [formTarget, setFormTarget] = useState<Supermarket | 'new' | null>(null);
  const [branchName, setBranchName] = useState<string | undefined>();
  const [branchGroupId, setBranchGroupId] = useState<string | undefined>();
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const rows = useMemo(() => supermarkets ?? [], [supermarkets]);
  const grouped = useMemo(() => {
    const byParent = new Map<string, { id: string | null; name: string; branches: Supermarket[] }>();
    rows.forEach(s => {
      const key = s.group_id || `unlinked-${s.id}`;
      if (!byParent.has(key)) byParent.set(key, { id: s.group_id, name: s.name, branches: [] });
      byParent.get(key)!.branches.push(s);
    });
    return [...byParent.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows]);

  async function onDelete(sm: Supermarket) {
    if (!window.confirm(`Delete ${sm.name}${sm.branch ? ` — ${sm.branch}` : ''} (${sm.code})? This cannot be undone.`)) return;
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
        <Button variant="primary" onClick={() => { setBranchName(undefined); setBranchGroupId(undefined); setFormTarget('new'); }}>
          <Plus size={15} /> Add supermarket or branch
        </Button>
      </div>

      {isLoading ? (
        <Table>
          <Thead><tr><Th>Code</Th><Th>Name</Th><Th>Contact</Th><Th align="right">Credit limit</Th><Th align="right">Outstanding</Th><Th align="right">Consignment</Th><Th>Status</Th><Th></Th></tr></Thead>
          <tbody><SkeletonRows rows={6} cols={8} /></tbody>
        </Table>
      ) : !rows.length ? (
        <EmptyState icon={Store} title="No supermarkets yet" description="Add a supermarket and its first branch to start tracking deliveries and credit." action={<Button variant="primary" onClick={() => { setBranchName(undefined); setBranchGroupId(undefined); setFormTarget('new'); }}>Add supermarket</Button>} />
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>Code</Th>
              <Th>Branch</Th>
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
            {grouped.map(group => <Fragment key={group.id || group.branches[0].id}>
              <tr className="bg-[#f0f5ec] dark:bg-[#1c2818]"><td colSpan={9} className="px-3 py-3"><div className="flex flex-wrap items-center gap-3"><Store size={16} className="text-[#668251] dark:text-[#a9bf86]"/><strong className="text-[13px] text-[#354532] dark:text-text-primary">{group.name}</strong><span className="text-[11px] text-[#83927b] dark:text-text-tertiary">{group.branches.length} {group.branches.length === 1 ? 'branch' : 'branches'}{search.trim() ? ' shown' : ''}</span><div className="ml-auto flex gap-2"><button type="button" onClick={() => { setBranchName(group.name); setBranchGroupId(group.id ?? undefined); setFormTarget('new'); }} className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#627c4c] dark:bg-bg-primary dark:text-[#b6cd86]"><Plus size={13}/> Add branch</button>{group.id && <button type="button" onClick={() => setRenaming({ id: group.id!, name: group.name })} className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#627c4c] dark:bg-bg-primary dark:text-[#b6cd86]"><Pencil size={12}/> Rename</button>}</div></div></td></tr>
            {group.branches.map((s) => {
              const status = creditStatus(s.outstanding, s.credit_limit);
              return (
                <Tr key={s.id}>
                  <Td className="font-medium text-[12.5px] text-text-secondary">{s.code}</Td>
                  <Td>
                    <Link to={`/supermarkets/${s.id}`} className="font-medium text-text-primary hover:text-brand-700">{s.branch || 'Main / unspecified'}</Link>
                  </Td>
                  <Td className="text-text-secondary font-medium text-[12.5px]">{s.tin || '—'}</Td>
                  <Td className="text-text-secondary">
                    {s.contact_name || '—'}
                    {s.phone && <div className="text-[12px] text-text-tertiary">{s.phone}</div>}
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
            })}</Fragment>)}
          </tbody>
        </Table>
      )}

      {formTarget && (
        <SupermarketFormModal
          sm={formTarget === 'new' ? undefined : formTarget}
          initialName={formTarget === 'new' ? branchName : undefined}
          initialGroupId={formTarget === 'new' ? branchGroupId : undefined}
          onClose={() => setFormTarget(null)}
        />
      )}
      {renaming && <RenameSupermarket group={renaming} onClose={() => setRenaming(null)} />}
    </div>
  );
}
