import type { ComponentPropsWithoutRef } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Activity01Icon,
  Alert02Icon,
  AlertCircleIcon,
  Archive01Icon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowLeft02Icon,
  ArrowRight01Icon,
  ArrowRight02Icon,
  ArrowUp02Icon,
  ArrowUpRight01Icon,
  BarcodeScanIcon,
  BatteryFullIcon,
  Cancel01Icon,
  CancelCircleIcon,
  ChartIncreaseIcon,
  CheckListIcon,
  CheckmarkCircle01Icon,
  CheckmarkCircle02Icon,
  CircleIcon,
  ClipboardListIcon,
  Clock01Icon,
  CloudUploadIcon,
  ComputerIcon,
  DashedLineCircleIcon,
  Delete02Icon,
  Download01Icon,
  DropletIcon,
  DropletsIcon,
  Dumbbell01Icon,
  Edit02Icon,
  EyeIcon,
  EyeOffIcon,
  FilterHorizontalIcon,
  FilterIcon,
  FlameIcon,
  Folder01Icon,
  Globe02Icon,
  HelpCircleIcon,
  Home01Icon,
  Image01Icon,
  ImageUpload01Icon,
  InboxIcon,
  InformationCircleIcon,
  Key01Icon,
  Layers01Icon,
  Leaf01Icon,
  LinkSquare02Icon,
  Loading03Icon,
  LockIcon,
  Logout01Icon,
  Mail01Icon,
  Maximize01Icon,
  Menu01Icon,
  Message01Icon,
  MessageAdd01Icon,
  Mic01Icon,
  MinusSignIcon,
  Notification01Icon,
  PaintBoardIcon,
  PauseIcon,
  PencilEdit01Icon,
  PieChartIcon,
  PlayIcon,
  PlusSignIcon,
  Pulse01Icon,
  Redo02Icon,
  RefreshIcon,
  Robot01Icon,
  RotateLeft01Icon,
  SaladIcon,
  ScanIcon,
  Search01Icon,
  SecurityCheckIcon,
  SentIcon,
  Shield01Icon,
  SidebarLeftIcon,
  SlidersHorizontalIcon,
  SmartPhone01Icon,
  SparklesIcon,
  StarIcon,
  Sun01Icon,
  Tablet01Icon,
  Target01Icon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  ThumbsUpIcon,
  Tick02Icon,
  Timer01Icon,
  Undo02Icon,
  UserAdd01Icon,
  UserIcon,
  UserMultipleIcon,
  VolumeHighIcon,
  Wifi01Icon,
  WifiOff01Icon,
  ZapIcon,
  ZoomInAreaIcon,
  ZoomOutAreaIcon
} from '@hugeicons/core-free-icons';

export type GymFlowIconProps = Omit<ComponentPropsWithoutRef<typeof HugeiconsIcon>, 'icon'>;

function createHugeIcon(icon: IconSvgElement) {
  return function Icon({ strokeWidth = 1.8, ...props }: GymFlowIconProps) {
    return <HugeiconsIcon icon={icon} strokeWidth={strokeWidth} {...props} />;
  };
}

export const Activity = createHugeIcon(Activity01Icon);
export const AlertCircle = createHugeIcon(AlertCircleIcon);
export const AlertTriangle = createHugeIcon(Alert02Icon);
export const AlignCenter = createHugeIcon(TextAlignCenterIcon);
export const AlignLeft = createHugeIcon(TextAlignLeftIcon);
export const AlignRight = createHugeIcon(TextAlignRightIcon);
export const Archive = createHugeIcon(Archive01Icon);
export const ArrowLeft = createHugeIcon(ArrowLeft02Icon);
export const ArrowRight = createHugeIcon(ArrowRight02Icon);
export const ArrowUp = createHugeIcon(ArrowUp02Icon);
export const ArrowUpRight = createHugeIcon(ArrowUpRight01Icon);
export const Battery = createHugeIcon(BatteryFullIcon);
export const Bell = createHugeIcon(Notification01Icon);
export const Bot = createHugeIcon(Robot01Icon);
export const Check = createHugeIcon(Tick02Icon);
export const CheckCircle = createHugeIcon(CheckmarkCircle01Icon);
export const CheckCircle2 = createHugeIcon(CheckmarkCircle02Icon);
export const ChevronDown = createHugeIcon(ArrowDown01Icon);
export const ChevronLeft = createHugeIcon(ArrowLeft01Icon);
export const ChevronRight = createHugeIcon(ArrowRight01Icon);
export const Circle = createHugeIcon(CircleIcon);
export const CircleDashed = createHugeIcon(DashedLineCircleIcon);
export const ClipboardList = createHugeIcon(ClipboardListIcon);
export const Clock = createHugeIcon(Clock01Icon);
export const CloudUpload = createHugeIcon(CloudUploadIcon);
export const Download = createHugeIcon(Download01Icon);
export const Droplet = createHugeIcon(DropletIcon);
export const Droplets = createHugeIcon(DropletsIcon);
export const Dumbbell = createHugeIcon(Dumbbell01Icon);
export const Edit2 = createHugeIcon(PencilEdit01Icon);
export const ExternalLink = createHugeIcon(LinkSquare02Icon);
export const Eye = createHugeIcon(EyeIcon);
export const EyeOff = createHugeIcon(EyeOffIcon);
export const Filter = createHugeIcon(FilterIcon);
export const Flame = createHugeIcon(FlameIcon);
export const Folder = createHugeIcon(Folder01Icon);
export const Globe = createHugeIcon(Globe02Icon);
export const HeartPulse = createHugeIcon(Pulse01Icon);
export const HelpCircle = createHugeIcon(HelpCircleIcon);
export const Home = createHugeIcon(Home01Icon);
export const ImageIcon = createHugeIcon(Image01Icon);
export const ImageUpload = createHugeIcon(ImageUpload01Icon);
export const Inbox = createHugeIcon(InboxIcon);
export const Info = createHugeIcon(InformationCircleIcon);
export const KeyRound = createHugeIcon(Key01Icon);
export const Layers = createHugeIcon(Layers01Icon);
export const Leaf = createHugeIcon(Leaf01Icon);
export const ListChecks = createHugeIcon(CheckListIcon);
export const Loader2 = createHugeIcon(Loading03Icon);
export const Lock = createHugeIcon(LockIcon);
export const LogOut = createHugeIcon(Logout01Icon);
export const Mail = createHugeIcon(Mail01Icon);
export const Maximize2 = createHugeIcon(Maximize01Icon);
export const Menu = createHugeIcon(Menu01Icon);
export const MessageSquare = createHugeIcon(Message01Icon);
export const MessageSquarePlus = createHugeIcon(MessageAdd01Icon);
export const Mic = createHugeIcon(Mic01Icon);
export const Minus = createHugeIcon(MinusSignIcon);
export const Monitor = createHugeIcon(ComputerIcon);
export const Palette = createHugeIcon(PaintBoardIcon);
export const PanelLeft = createHugeIcon(SidebarLeftIcon);
export const Pause = createHugeIcon(PauseIcon);
export const PieChart = createHugeIcon(PieChartIcon);
export const Play = createHugeIcon(PlayIcon);
export const Plus = createHugeIcon(PlusSignIcon);
export const Redo2 = createHugeIcon(Redo02Icon);
export const RefreshCw = createHugeIcon(RefreshIcon);
export const RotateCcw = createHugeIcon(RotateLeft01Icon);
export const Salad = createHugeIcon(SaladIcon);
export const Scan = createHugeIcon(ScanIcon);
export const ScanBarcode = createHugeIcon(BarcodeScanIcon);
export const Search = createHugeIcon(Search01Icon);
export const Send = createHugeIcon(SentIcon);
export const Shield = createHugeIcon(Shield01Icon);
export const ShieldCheck = createHugeIcon(SecurityCheckIcon);
export const Sliders = createHugeIcon(SlidersHorizontalIcon);
export const SlidersHorizontal = createHugeIcon(FilterHorizontalIcon);
export const Smartphone = createHugeIcon(SmartPhone01Icon);
export const Sparkles = createHugeIcon(SparklesIcon);
export const SquarePen = createHugeIcon(Edit02Icon);
export const Star = createHugeIcon(StarIcon);
export const Sun = createHugeIcon(Sun01Icon);
export const Tablet = createHugeIcon(Tablet01Icon);
export const Target = createHugeIcon(Target01Icon);
export const ThumbsUp = createHugeIcon(ThumbsUpIcon);
export const Timer = createHugeIcon(Timer01Icon);
export const Trash2 = createHugeIcon(Delete02Icon);
export const TrendingUp = createHugeIcon(ChartIncreaseIcon);
export const Undo2 = createHugeIcon(Undo02Icon);
export const User = createHugeIcon(UserIcon);
export const UserPlus = createHugeIcon(UserAdd01Icon);
export const Users = createHugeIcon(UserMultipleIcon);
export const Volume2 = createHugeIcon(VolumeHighIcon);
export const Wifi = createHugeIcon(Wifi01Icon);
export const WifiOff = createHugeIcon(WifiOff01Icon);
export const X = createHugeIcon(Cancel01Icon);
export const XCircle = createHugeIcon(CancelCircleIcon);
export const Zap = createHugeIcon(ZapIcon);
export const ZoomIn = createHugeIcon(ZoomInAreaIcon);
export const ZoomOut = createHugeIcon(ZoomOutAreaIcon);
