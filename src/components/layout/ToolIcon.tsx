import {
  Combine,
  FileImage,
  FilePen,
  Hash,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  LockOpen,
  Minimize2,
  PenTool,
  Scissors,
  ScanText,
  Stamp,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  combine: Combine,
  scissors: Scissors,
  'layout-grid': LayoutGrid,
  'minimize-2': Minimize2,
  image: ImageIcon,
  'file-image': FileImage,
  'scan-text': ScanText,
  lock: Lock,
  'lock-open': LockOpen,
  'pen-tool': PenTool,
  'file-pen': FilePen,
  stamp: Stamp,
  hash: Hash,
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
