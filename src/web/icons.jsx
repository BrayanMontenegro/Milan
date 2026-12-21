import React from 'react';
import {
  Activity, AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Award, BadgeCheck,
  BarChart3, Briefcase, Calendar, CalendarCheck, CalendarDays, CalendarSearch,
  Check, CheckCircle, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  Circle, CircleAlert, CircleCheck, CircleUserRound, CircleX, Clipboard,
  ClipboardCheck, ClipboardList, ClipboardPlus, Clock, Clock3, Database,
  DollarSign, Droplets, Edit2, Edit3, Eye, EyeOff, ExternalLink, FilePen,
  FilePlus, FileText, Filter, Folder, Gauge, Hash, Heart, HeartPulse, History,
  House, Inbox, Info, Key, Layers, LayoutGrid, Link2, LockKeyhole, LogOut,
  Mail, MapPin, Menu, MessageCircle, MessageSquare, Minus, Navigation,
  Phone, PhoneCall, Pill, Plus, PlusCircle, Receipt, ReceiptText, RefreshCcw,
  RefreshCw, RotateCcw, RotateCw, Ruler, Search, Send, Settings, Share2,
  Shield, ShieldCheck, ShieldOff, Syringe, Stethoscope, Tag, Tags,
  Thermometer, Trash, Trash2, User, UserRound, UserRoundCheck, UserRoundPlus,
  UserRoundSearch, UserRoundX, Users, Weight, X, Zap, Bot,
} from 'lucide-react';

const icons = {
  Activity, AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Award, BadgeCheck,
  BarChart3, Briefcase, Calendar, CalendarCheck, CalendarDays, CalendarSearch,
  Check, CheckCircle, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  Circle, CircleAlert, CircleCheck, CircleUserRound, CircleX, Clipboard,
  ClipboardCheck, ClipboardList, ClipboardPlus, Clock, Clock3, Database,
  DollarSign, Droplets, Edit2, Edit3, Eye, EyeOff, ExternalLink, FilePen,
  FilePlus, FileText, Filter, Folder, Gauge, Hash, Heart, HeartPulse, History,
  House, Inbox, Info, Key, Layers, LayoutGrid, Link2, LockKeyhole, LogOut,
  Mail, MapPin, Menu, MessageCircle, MessageSquare, Minus, Navigation,
  Phone, PhoneCall, Pill, Plus, PlusCircle, Receipt, ReceiptText, RefreshCcw,
  RefreshCw, RotateCcw, RotateCw, Ruler, Search, Send, Settings, Share2,
  Shield, ShieldCheck, ShieldOff, Syringe, Stethoscope, Tag, Tags,
  Thermometer, Trash, Trash2, User, UserRound, UserRoundCheck, UserRoundPlus,
  UserRoundSearch, UserRoundX, Users, Weight, X, Zap, Bot,
};

const aliases = {
  'account-child-outline': 'UserRound',
  'account-circle-outline': 'CircleUserRound',
  'account-edit-outline': 'Edit3',
  'account-heart-outline': 'Heart',
  'account-search-outline': 'UserRoundSearch',
  'alert-circle-outline': 'CircleAlert',
  'arrow-forward-outline': 'ArrowRight',
  'badge-account-horizontal-outline': 'BadgeCheck',
  'badge-account-outline': 'BadgeCheck',
  body: 'Activity',
  'calendar-account': 'CalendarDays',
  'calendar-blank-outline': 'Calendar',
  'calendar-clock': 'Clock3',
  'card-account-details-outline': 'UserRound',
  'chat-outline': 'MessageCircle',
  'check-circle': 'CircleCheck',
  'check-circle-outline': 'CircleCheck',
  'checkmark-circle': 'CircleCheck',
  'clipboard-check-outline': 'ClipboardCheck',
  'clipboard-pulse': 'ClipboardPlus',
  'clipboard-pulse-outline': 'ClipboardPlus',
  'clipboard-search-outline': 'Search',
  'clipboard-text-off-outline': 'Clipboard',
  'clipboard-text-outline': 'ClipboardList',
  'clock-check-outline': 'Clock3',
  'clock-outline': 'Clock',
  'clock-time-four-outline': 'Clock3',
  'close-circle': 'CircleX',
  'eye-outline': 'Eye',
  'eye-off-outline': 'EyeOff',
  'face-man-profile': 'UserRound',
  'file-document-edit-outline': 'FilePen',
  'file-document-plus-outline': 'FilePlus',
  'file-invoice-dollar': 'Receipt',
  'folder-account-outline': 'Folder',
  'format-list-checks': 'ClipboardCheck',
  'gender-male-female': 'Users',
  'heart-pulse': 'HeartPulse',
  'human-male-height': 'Ruler',
  'information-circle-outline': 'Info',
  'key-alert-outline': 'Key',
  'lock-check-outline': 'LockKeyhole',
  'lock-closed-outline': 'LockKeyhole',
  'logo-whatsapp': 'MessageCircle',
  'medical-bag': 'Briefcase',
  'people-outline': 'Users',
  'person-add-outline': 'UserRoundPlus',
  'receipt-text-outline': 'ReceiptText',
  'scale-bathroom': 'Weight',
  'shield-account-outline': 'Shield',
  'shield-check-outline': 'ShieldCheck',
  'shield-checkmark': 'ShieldCheck',
  'shield-lock-outline': 'Shield',
  'tag-multiple': 'Tags',
  'tag-outline': 'Tag',
  'tape-measure': 'Ruler',
  'th-large': 'LayoutGrid',
  'user-check': 'UserRoundCheck',
  'user-injured': 'UserRound',
  'user-md': 'Stethoscope',
  'user-x': 'UserRoundX',
  lungs: 'Activity',
  water: 'Droplets',
  'water-percent': 'Droplets',
  whatsapp: 'MessageCircle',
  'weight-kilogram': 'Weight',
};

function resolveIcon(name) {
  const raw = String(name || '').replace(/^(ios|md|fa|mci)-/, '');
  const exact = aliases[raw] || raw
    .replace(/-(outline|sharp|solid|filled|circle|variant)$/g, '')
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return icons[exact] || Circle;
}

export function WebIcon({ name, size = 20, color = 'currentColor', style, ...props }) {
  const Icon = resolveIcon(name);
  return <Icon size={size} color={color} style={style} aria-hidden="true" {...props} />;
}

export const Feather = WebIcon;
export const Ionicons = WebIcon;
export const MaterialCommunityIcons = WebIcon;
export const FontAwesome5 = WebIcon;
