import {
  ClipboardList,
  Combine,
  FileImage,
  FilePen,
  FileSpreadsheet,
  FileText,
  Hash,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LockOpen,
  Minimize2,
  PenTool,
  Scissors,
  ScanText,
  ShieldCheck,
  Stamp,
  Mic,
  Volume2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  combine: Combine,
  scissors: Scissors,
  'layout-grid': LayoutGrid,
  'minimize-2': Minimize2,
  image: ImageIcon,
  'file-image': FileImage,
  'file-text': FileText,
  'file-spreadsheet': FileSpreadsheet,
  'scan-text': ScanText,
  shield: ShieldCheck,
  lock: Lock,
  'lock-open': LockOpen,
  'pen-tool': PenTool,
  'file-pen': FilePen,
  'clipboard-list': ClipboardList,
  stamp: Stamp,
  hash: Hash,
  'volume-2': Volume2,
  mic: Mic,
  sparkles: Sparkles,
};

export function ToolIcon({
  icon,
  className = 'h-6 w-6',
}: {
  icon: string;
  className?: string;
}) {
  const Icon = ICONS[icon] ?? FileImage;
  return <Icon className={className} aria-hidden="true" />;
}
