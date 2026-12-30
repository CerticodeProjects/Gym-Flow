import React from 'react';
import { View } from 'react-native';
import * as Lucide from 'lucide-react-native';
import type { SFSymbolProps } from './types';

export * from './types';
export * from './SFSymbol';

type LucideComp = React.ComponentType<any>;

function wrapLucide(IconComp: LucideComp, displayName: string): React.FC<SFSymbolProps> {
  const Wrapped: React.FC<SFSymbolProps> = ({
    size = 24,
    color = '#FFFFFF',
    fill,
    strokeWidth = 2,
    style,
  }) => {
    const iconProps: Record<string, unknown> = { size, color, strokeWidth };
    if (fill) {
      iconProps.fill = fill;
    }
    const icon = React.createElement(IconComp, iconProps);
    return style ? React.createElement(View, { style }, icon) : icon;
  };
  Wrapped.displayName = displayName;
  return Wrapped;
}

// Unified Lucide React Native icon library (replaces legacy hand-drawn SF Symbol paths)
export const Activity = wrapLucide(Lucide.Activity, 'Activity');
export const AlertCircle = wrapLucide(Lucide.BadgeExclamationPoint, 'AlertCircle');
export const Archive = wrapLucide(Lucide.Archive, 'Archive');
export const ArchiveBox = wrapLucide(Lucide.Archive, 'ArchiveBox');
export const ArrowLeft = wrapLucide(Lucide.ArrowLeft, 'ArrowLeft');
export const ArrowRight = wrapLucide(Lucide.ArrowRight, 'ArrowRight');
export const ArrowUp = wrapLucide(Lucide.ArrowUp, 'ArrowUp');
export const Award = wrapLucide(Lucide.Award, 'Award');
export const Bell = wrapLucide(Lucide.Bell, 'Bell');
export const Bookmark = wrapLucide(Lucide.Bookmark, 'Bookmark');
// AI Coach uses a clean conversation icon
export const Bot = wrapLucide(Lucide.MessageCircle, 'Bot');
export const MessageCircle = wrapLucide(Lucide.MessageCircle, 'MessageCircle');
export const MessagesSquare = wrapLucide(Lucide.MessagesSquare, 'MessagesSquare');
export const Calendar = wrapLucide(Lucide.Calendar, 'Calendar');
export const CalendarDays = wrapLucide(Lucide.CalendarClock, 'CalendarDays');
export const Camera = wrapLucide(Lucide.Camera, 'Camera');
export const Check = wrapLucide(Lucide.Check, 'Check');
export const CheckCircle = wrapLucide(Lucide.CircleCheck, 'CheckCircle');
export const CheckCircle2 = wrapLucide(Lucide.CircleCheckBig, 'CheckCircle2');
export const ChevronDown = wrapLucide(Lucide.ChevronDown, 'ChevronDown');
export const ChevronLeft = wrapLucide(Lucide.ChevronLeft, 'ChevronLeft');
export const ChevronRight = wrapLucide(Lucide.ChevronRight, 'ChevronRight');
export const Clock = wrapLucide(Lucide.Clock, 'Clock');
export const Code = wrapLucide(Lucide.Code, 'Code');
export const Droplet = wrapLucide(Lucide.Droplet, 'Droplet');
export const Droplets = wrapLucide(Lucide.Droplets, 'Droplets');
export const Dumbbell = wrapLucide(Lucide.Dumbbell, 'Dumbbell');
export const Edit2 = wrapLucide(Lucide.Pencil, 'Edit2');
export const Edit3 = wrapLucide(Lucide.SquarePen, 'Edit3');
export const Eye = wrapLucide(Lucide.Eye, 'Eye');
export const EyeOff = wrapLucide(Lucide.EyeOff, 'EyeOff');
export const FaceId = wrapLucide(Lucide.ScanFace, 'FaceId');
export const TouchId = wrapLucide(Lucide.FingerprintPattern, 'TouchId');
export const FileText = wrapLucide(Lucide.FileText, 'FileText');
export const Flame = wrapLucide(Lucide.Flame, 'Flame');
export const HeartPulse = wrapLucide(Lucide.HeartPulse, 'HeartPulse');
export const HelpCircle = wrapLucide(Lucide.BadgeQuestionMark, 'HelpCircle');
export const History = wrapLucide(Lucide.ClockArrowUp, 'History');
export const Home = wrapLucide(Lucide.House, 'Home');
export const Image = wrapLucide(Lucide.Image, 'Image');
export const Leaf = wrapLucide(Lucide.Leaf, 'Leaf');
export const Lightbulb = wrapLucide(Lucide.Lightbulb, 'Lightbulb');
export const List = wrapLucide(Lucide.List, 'List');
export const Lock = wrapLucide(Lucide.Lock, 'Lock');
export const LogOut = wrapLucide(Lucide.LogOut, 'LogOut');
export const Mail = wrapLucide(Lucide.Mail, 'Mail');
export const MapPin = wrapLucide(Lucide.MapPin, 'MapPin');
export const Menu = wrapLucide(Lucide.Menu, 'Menu');
export const Mic = wrapLucide(Lucide.Mic, 'Mic');
export const Minus = wrapLucide(Lucide.Minus, 'Minus');
export const Notebook = wrapLucide(Lucide.NotebookText, 'Notebook');
export const NoteText = wrapLucide(Lucide.NotebookText, 'NoteText');
export const PenLine = wrapLucide(Lucide.PenLine, 'PenLine');
export const Phone = wrapLucide(Lucide.Phone, 'Phone');
export const Play = wrapLucide(Lucide.Play, 'Play');
export const Plus = wrapLucide(Lucide.Plus, 'Plus');
export const RefreshCw = wrapLucide(Lucide.RefreshCw, 'RefreshCw');
export const Repeat = wrapLucide(Lucide.Repeat, 'Repeat');
export const RotateCcw = wrapLucide(Lucide.RotateCcw, 'RotateCcw');
export const Salad = wrapLucide(Lucide.Utensils, 'Salad');
export const Scale = wrapLucide(Lucide.Scale, 'Scale');
export const ScanBarcode = wrapLucide(Lucide.ScanBarcode, 'ScanBarcode');
export const Search = wrapLucide(Lucide.Search, 'Search');
export const Shield = wrapLucide(Lucide.Shield, 'Shield');
export const ShieldAlert = wrapLucide(Lucide.ShieldBan, 'ShieldAlert');
export const ShieldCheck = wrapLucide(Lucide.ShieldCheck, 'ShieldCheck');
export const Sliders = wrapLucide(Lucide.SlidersHorizontal, 'Sliders');
// Intentionally avoid sparkle-star icon across the app
export const Sparkles = wrapLucide(Lucide.SlidersHorizontal, 'Sparkles');
export const SparklesBubble = wrapLucide(Lucide.MessagesSquare, 'SparklesBubble');
export const SquarePen = wrapLucide(Lucide.SquarePen, 'SquarePen');
export const Square = wrapLucide(Lucide.Square, 'Square');
export const Stop = wrapLucide(Lucide.Square, 'Stop');
export const StopCircle = wrapLucide(Lucide.CircleStop, 'StopCircle');
export const Target = wrapLucide(Lucide.Target, 'Target');
export const Timer = wrapLucide(Lucide.Timer, 'Timer');
export const Trash = wrapLucide(Lucide.Trash, 'Trash');
export const Trash2 = wrapLucide(Lucide.Trash, 'Trash2');
export const TrendingDown = wrapLucide(Lucide.TrendingDown, 'TrendingDown');
export const TrendingUp = wrapLucide(Lucide.TrendingUp, 'TrendingUp');
export const User = wrapLucide(Lucide.User, 'User');
export const Users = wrapLucide(Lucide.Users, 'Users');
export const Volume1 = wrapLucide(Lucide.Volume1, 'Volume1');
export const Volume2 = wrapLucide(Lucide.Volume2, 'Volume2');
export const VolumeX = wrapLucide(Lucide.VolumeX, 'VolumeX');
export const Watch = wrapLucide(Lucide.Watch, 'Watch');
export const Wheat = wrapLucide(Lucide.Wheat, 'Wheat');
export const WifiOff = wrapLucide(Lucide.WifiOff, 'WifiOff');
export const X = wrapLucide(Lucide.X, 'X');
export const XCircle = wrapLucide(Lucide.CircleX, 'XCircle');
export const Zap = wrapLucide(Lucide.Zap, 'Zap');
export const ZapOff = wrapLucide(Lucide.ZapOff, 'ZapOff');

// Common aliases used in components
export const ImageLucide = Image;
export const CalendarIcon = Calendar;
export const UserIcon = User;
