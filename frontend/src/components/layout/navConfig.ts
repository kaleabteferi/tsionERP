import {
  LayoutDashboard,
  Store,
  MapPin,
  Package,
  Truck,
  Wallet,
  ReceiptText,
  FileText,
  Download,
  LineChart,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  title: string; // shown in the topbar
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, title: 'Dashboard' }],
  },
  {
    label: 'Operations',
    items: [
      { to: '/supermarkets', label: 'Supermarkets', icon: Store, title: 'Supermarket Management' },
      { to: '/maps', label: 'Maps View', icon: MapPin, title: 'Supermarket Locations Map' },
      { to: '/inventory', label: 'Inventory', icon: Package, title: 'Warehouse & Inventory' },
      { to: '/deliveries', label: 'Deliveries', icon: Truck, title: 'Deliveries & Distribution' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/receivables', label: 'Receivables', icon: Wallet, title: 'Credit & Receivables' },
      { to: '/payments', label: 'Payments', icon: ReceiptText, title: 'Payment Records' },
    ],
  },
  {
    label: 'Documents',
    items: [
      { to: '/documents', label: 'Generate PDFs', icon: FileText, title: 'Document Generation' },
      { to: '/manuals/cash-register', label: 'Cash Register Manual', icon: ReceiptText, title: 'Cash Register Manual' },
      { to: '/export', label: 'Export Data', icon: Download, title: 'Export Data' },
    ],
  },
  {
    label: 'Reports',
    items: [{ to: '/reports', label: 'Analytics', icon: LineChart, title: 'Analytics & Reports' }],
  },
];

// Curated subset for the space-constrained mobile bottom bar — everything
// else is still one tap away via the hamburger/sidebar.
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard, title: 'Dashboard' },
  { to: '/deliveries', label: 'Deliveries', icon: Truck, title: 'Deliveries & Distribution' },
  { to: '/inventory', label: 'Stock', icon: Package, title: 'Warehouse & Inventory' },
  { to: '/receivables', label: 'Credit', icon: Wallet, title: 'Credit & Receivables' },
  { to: '/documents', label: 'Docs', icon: FileText, title: 'Document Generation' },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);
