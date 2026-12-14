import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  BadgeCheck,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flag,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  PlusCircle,
  QrCode,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteMenu,
  fetchCommentsForSppg,
  fetchIncidentReportsForSppg,
  replyCommentAsSppg,
  saveSppgUnitSettings,
  seedInitialSppgAndMenus,
  setCommentVisibility,
  removeComment,
  updateIncidentTicket,
  upsertMenu,
} from '../lib/simbgService';
import type {
  AppRole,
  CommentItem,
  IncidentPriority,
  IncidentReport,
  IncidentStatus,
  MenuItem,
  SppgUnit,
  SppgVerificationStatus,
} from '../types/simbg';
import { HeroOverviewCard } from './HeroOverviewCard';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  compressAndUploadImage,
  formatTimestamp,
  getEffectiveIncidentPriority,
  getTodayDateStr,
  getUnitServedSchools,
  hashClassPin,
} from '../lib/utils';

type AdminTab = 'ringkasan' | 'menu' | 'komentar' | 'laporan' | 'pengaturan';

interface AdminDashboardProps {
  role: AppRole;
  onChangeRole: (role: AppRole) => void;
  onExitToViewers: () => void;
  allUnits: SppgUnit[];
  sppgUnit: SppgUnit;
  allMenus: MenuItem[];
  menus: MenuItem[];
  allComments: CommentItem[];
  localComments: CommentItem[];
  allReports: IncidentReport[];
  localReports: IncidentReport[];
  hasPersistedUnit: boolean;
  onSelectAdminUnit: (sppgId: string) => void;
  onDataChanged: () => Promise<void>;
  onLocalUpsertMenu: (menu: MenuItem) => void;
  onLocalDeleteMenu: (menuId: string) => void;
  onLocalReplyComment: (commentId: string, replyText: string) => void;
  onLocalToggleComment: (commentId: string, status: 'visible' | 'hidden') => void;
  onLocalDeleteComment: (commentId: string) => void;
  onLocalUpdateTicket: (ticketCode: string, status: IncidentStatus, adminNote: string) => void;
  onLocalUpdateUnit: (unit: SppgUnit) => void;
  onLocalCreateUnit?: (unit: SppgUnit) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  role,
  onChangeRole,
  onExitToViewers,
  allUnits,
  sppgUnit,
  allMenus,
  menus,
  allComments,
  localComments,
  allReports,
  localReports,
  hasPersistedUnit,
  onSelectAdminUnit,
  onDataChanged,
  onLocalUpsertMenu,
  onLocalDeleteMenu,
  onLocalReplyComment,
  onLocalToggleComment,
  onLocalDeleteComment,
  onLocalUpdateTicket,
  onLocalUpdateUnit,
  onLocalCreateUnit,
}) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(role === 'admin' ? 'ringkasan' : 'menu');
  const [seeding, setSeeding] = useState(false);

  const [cloudComments, setCloudComments] = useState<CommentItem[]>([]);
  const [cloudReports, setCloudReports] = useState<IncidentReport[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [toast, setToast] = useState<string>('');

  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [menuDate, setMenuDate] = useState(getTodayDateStr());
  const [menuTitle, setMenuTitle] = useState('');
  const [menuComponentsText, setMenuComponentsText] = useState('');
  const [menuCalories, setMenuCalories] = useState('');
  const [menuProtein, setMenuProtein] = useState('');
  const [largeServingNotes, setLargeServingNotes] = useState('');
  const [smallCalories, setSmallCalories] = useState('');
  const [smallProtein, setSmallProtein] = useState('');
  const [smallServingNotes, setSmallServingNotes] = useState('');
  const [menuAllergensText, setMenuAllergensText] = useState('');
  const [menuNotes, setMenuNotes] = useState('');
  const [menuPhotos, setMenuPhotos] = useState<string[]>([]);
  const [uploadingMenuPhoto, setUploadingMenuPhoto] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [commentFilter, setCommentFilter] = useState<'all' | 'private' | 'flagged' | 'hidden'>('all');
  const [reportFilter, setReportFilter] = useState<'all' | IncidentPriority>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [ticketNotes, setTicketNotes] = useState<Record<string, string>>({});
  const [ticketStatuses, setTicketStatuses] = useState<Record<string, IncidentStatus>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  const [unitName, setUnitName] = useState(sppgUnit.name);
  const [servedSchoolsText, setServedSchoolsText] = useState(
    getUnitServedSchools(sppgUnit).join('\n'),
  );
  const [unitSlug, setUnitSlug] = useState(sppgUnit.slug);
  const [unitAddress, setUnitAddress] = useState(sppgUnit.address || '');
  const [requirePin, setRequirePin] = useState(sppgUnit.requireClassPin);
  const [newClassPin, setNewClassPin] = useState('');
  const [blacklistText, setBlacklistText] = useState((sppgUnit.blacklistWords || []).join(', '));
  const [savingSettings, setSavingSettings] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [showRegisterSppg, setShowRegisterSppg] = useState(false);
  const [regUnitName, setRegUnitName] = useState('');
  const [regSchoolsText, setRegSchoolsText] = useState('');
  const [regDistrict, setRegDistrict] = useState('Kec. Bawang');
  const [regAddress, setRegAddress] = useState('');
  const [regPicName, setRegPicName] = useState('');
  const [regPicContact, setRegPicContact] = useState('');
  const [regSuccessMsg, setRegSuccessMsg] = useState('');

  const isCloudMode = Boolean(user) && role !== 'viewers';
  const activeComments = isCloudMode
    ? cloudComments
    : role === 'admin'
      ? allComments
      : localComments;
  const activeReports = isCloudMode
    ? cloudReports
    : role === 'admin'
      ? allReports
      : localReports;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    setUnitName(sppgUnit.name);
    setServedSchoolsText(getUnitServedSchools(sppgUnit).join('\n'));
    setUnitSlug(sppgUnit.slug);
    setUnitAddress(sppgUnit.address || '');
    setRequirePin(sppgUnit.requireClassPin);
    setBlacklistText((sppgUnit.blacklistWords || []).join(', '));
    setEditingMenu(null);
  }, [sppgUnit]);

  useEffect(() => {
    const initNotes: Record<string, string> = {};
    const initStatuses: Record<string, IncidentStatus> = {};
    activeReports.forEach((r) => {
      initNotes[r.ticketCode] = r.adminNote || '';
      initStatuses[r.ticketCode] = r.status;
    });
    setTicketNotes(initNotes);
    setTicketStatuses(initStatuses);
  }, [activeReports]);

  const schoolShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?sppg=${unitSlug || sppgUnit.slug}`
      : `/?sppg=${sppgUnit.slug}`;

  useEffect(() => {
    QRCode.toDataURL(schoolShareUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#1B4965', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [schoolShareUrl]);

  const loadAdminQueues = async () => {
    if (!user || role === 'viewers') return;
    setLoadingAdminData(true);
    try {
      const [cList, rList] = await Promise.all([
        fetchCommentsForSppg(sppgUnit.sppgId),
        fetchIncidentReportsForSppg(sppgUnit.sppgId),
      ]);
      setCloudComments(cList);
      setCloudReports(rList);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat data moderasi admin. Pastikan akun Anda terdaftar sebagai Admin SPPG.',
      );
    } finally {
      setLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (authReady && user && role !== 'viewers') {
      void loadAdminQueues();
    }
  }, [authReady, user, role, sppgUnit.sppgId]);

  useEffect(() => {
    if (role === 'sppg' && activeTab === 'ringkasan') {
      setActiveTab('menu');
    } else if (role === 'admin') {
      setActiveTab('ringkasan');
    }
  }, [role]);

  const handleLoginCloud = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onChangeRole('admin');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleEnterRoleSppg = (sppgId: string) => {
    setAuthError('');
    const targetUnit = allUnits.find((u) => u.sppgId === sppgId);
    if (!targetUnit) return;
    if (targetUnit.verificationStatus === 'suspended') {
      setAuthError(
        `Akses akun ${targetUnit.name} sedang ditangguhkan oleh Admin Kab. Banjarnegara. Hubungi Admin untuk pengaktifan kembali.`,
      );
      return;
    }
    if (targetUnit.verificationStatus !== 'verified') {
      setAuthError(
        `Akun ${targetUnit.name} masih menunggu verifikasi Admin Kab. Banjarnegara agar terpercaya sebelum dapat mengelola menu.`,
      );
      return;
    }
    onSelectAdminUnit(sppgId);
    onChangeRole('sppg');
    setActiveTab('menu');
  };

  const handleRegisterSppgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setRegSuccessMsg('');
    const parsedSchools = regSchoolsText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!regUnitName.trim() || parsedSchools.length === 0 || !regPicName.trim() || !regPicContact.trim()) {
      setAuthError('Lengkapi nama unit SPPG, minimal 1 sekolah penerima, nama PIC, dan nomor kontak PIC.');
      return;
    }
    const baseSlug = regUnitName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = baseSlug || `sppg-${Date.now()}`;
    const sppgId = allUnits.some((u) => u.sppgId === slug)
      ? `${slug}-${Math.floor(100 + Math.random() * 900)}`
      : slug;

    const newUnit: SppgUnit = {
      sppgId,
      slug: sppgId,
      name: regUnitName.trim(),
      schoolName: parsedSchools[0],
      servedSchools: parsedSchools,
      district: regDistrict.trim() || undefined,
      address: regAddress.trim() || undefined,
      verificationStatus: 'pending',
      picName: regPicName.trim(),
      picContact: regPicContact.trim(),
      requireClassPin: false,
      blacklistWords: ['kasar', 'hoax'],
    };

    onLocalCreateUnit?.(newUnit);
    setRegSuccessMsg(
      `Pengajuan akun ${newUnit.name} (${parsedSchools.length} sekolah) berhasil dikirim. Status saat ini: Menunggu Verifikasi Admin Kab. Banjarnegara.`,
    );
    setRegUnitName('');
    setRegSchoolsText('');
    setRegAddress('');
    setRegPicName('');
    setRegPicContact('');
    setShowRegisterSppg(false);
  };

  const handleVerifyUnitStatus = (unit: SppgUnit, nextStatus: SppgVerificationStatus) => {
    const updatedUnit: SppgUnit = {
      ...unit,
      verificationStatus: nextStatus,
      verifiedBy: nextStatus === 'verified' ? user?.email || 'Admin Kab. Banjarnegara' : unit.verifiedBy,
      verifiedAt: nextStatus === 'verified' ? new Date().toISOString() : unit.verifiedAt,
    };
    onLocalUpdateUnit(updatedUnit);
    if (nextStatus === 'verified') {
      showToast(`Akun ${unit.name} telah diverifikasi & diaktifkan.`);
    } else if (nextStatus === 'suspended') {
      showToast(`Akses akun ${unit.name} ditangguhkan.`);
    }
  };

  const handleEnterRoleAdmin = () => {
    setAuthError('');
    onChangeRole('admin');
    setActiveTab('ringkasan');
  };

  const handleExitRole = async () => {
    if (user) {
      await signOut(auth);
    }
    onChangeRole('viewers');
  };

  const handleSeedInitial = async () => {
    setSeeding(true);
    setAuthError('');
    try {
      await seedInitialSppgAndMenus(sppgUnit);
      await onDataChanged();
      await loadAdminQueues();
      showToast('Data unit SPPG dan 4 menu contoh berhasil diterbitkan ke Firestore.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menerbitkan data awal.');
    } finally {
      setSeeding(false);
    }
  };

  const resetMenuForm = () => {
    setEditingMenu(null);
    setMenuDate(getTodayDateStr());
    setMenuTitle('');
    setMenuComponentsText('');
    setMenuCalories('');
    setMenuProtein('');
    setLargeServingNotes('');
    setSmallCalories('');
    setSmallProtein('');
    setSmallServingNotes('');
    setMenuAllergensText('');
    setMenuNotes('');
    setMenuPhotos([]);
  };

  const loadMenuIntoEditor = (m: MenuItem, asTemplate = false) => {
    if (asTemplate) {
      setEditingMenu(null);
      setMenuDate(getTodayDateStr());
      setMenuPhotos([]);
    } else {
      setEditingMenu(m);
      setMenuDate(m.date);
      setMenuPhotos(m.photoUrls || []);
    }
    setMenuTitle(m.title);
    setMenuComponentsText(m.components.join(', '));
    const largeCal = m.portions?.large?.calories ?? m.calories;
    const largePro = m.portions?.large?.proteinGrams ?? m.proteinGrams;
    setMenuCalories(largeCal ? String(largeCal) : '');
    setMenuProtein(largePro ? String(largePro) : '');
    setLargeServingNotes(m.portions?.large?.servingNotes || '');
    setSmallCalories(m.portions?.small?.calories ? String(m.portions.small.calories) : '');
    setSmallProtein(m.portions?.small?.proteinGrams ? String(m.portions.small.proteinGrams) : '');
    setSmallServingNotes(m.portions?.small?.servingNotes || '');
    setMenuAllergensText((m.allergens || []).join(', '));
    setMenuNotes(m.notes || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadMenuPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = 3 - menuPhotos.length;
    if (remainingSlots <= 0) {
      showToast('Maksimal 3 foto per menu.');
      return;
    }

    setUploadingMenuPhoto(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const res = await compressAndUploadImage(file);
        uploaded.push(res.url);
      }
      setMenuPhotos((prev) => [...prev, ...uploaded].slice(0, 3));
      showToast(`${uploaded.length} foto terkompresi dan siap disimpan.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploadingMenuPhoto(false);
    }
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const components = menuComponentsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (components.length === 0) {
      setAuthError('Masukkan minimal 1 komponen lauk (pisahkan dengan koma).');
      return;
    }
    const allergens = menuAllergensText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSavingMenu(true);
    try {
      if (isCloudMode) {
        if (!hasPersistedUnit) {
          await saveSppgUnitSettings(sppgUnit);
        }
        await upsertMenu({
          sppgId: sppgUnit.sppgId,
          date: menuDate,
          title: menuTitle,
          components,
          calories: menuCalories ? Number(menuCalories) : undefined,
          proteinGrams: menuProtein ? Number(menuProtein) : undefined,
          allergens,
          photoUrls: menuPhotos,
          notes: menuNotes,
          existingMenu: editingMenu,
        });
        await onDataChanged();
      } else {
        const menuId = editingMenu?.id || `${sppgUnit.sppgId}_${menuDate}`;
        const largeCalNum = menuCalories ? Number(menuCalories) : undefined;
        const largeProNum = menuProtein ? Number(menuProtein) : undefined;
        const smallCalNum = smallCalories
          ? Number(smallCalories)
          : largeCalNum
            ? Math.round(largeCalNum * 0.68)
            : undefined;
        const smallProNum = smallProtein
          ? Number(smallProtein)
          : largeProNum
            ? Math.round(largeProNum * 0.68)
            : undefined;

        const localItem: MenuItem = {
          id: menuId,
          sppgId: sppgUnit.sppgId,
          date: menuDate,
          title: menuTitle.trim(),
          components,
          calories: largeCalNum,
          proteinGrams: largeProNum,
          portions: {
            large: {
              calories: largeCalNum,
              proteinGrams: largeProNum,
              targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
              servingNotes: largeServingNotes.trim() || undefined,
            },
            small: {
              calories: smallCalNum,
              proteinGrams: smallProNum,
              targetLabel: 'PAUD / TK & SD Kls 1–3',
              servingNotes: smallServingNotes.trim() || undefined,
            },
          },
          allergens,
          stage: menuPhotos.length > 0 ? 'photo_ready' : 'scheduled',
          photoUrls: menuPhotos,
          notes: menuNotes.trim() || undefined,
          reactionCounts: editingMenu?.reactionCounts || {
            gasabar: 0,
            enak: 0,
            porsi_pas: 0,
            kurang_pas: 0,
          },
          createdAt: editingMenu?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        onLocalUpsertMenu(localItem);
      }

      resetMenuForm();
      showToast(
        menuPhotos.length > 0
          ? 'Menu disimpan dengan status Foto Asli Tersedia.'
          : 'Jadwal menu (Tahap 1) berhasil diterbitkan.',
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleDeleteMenu = async (menuId: string) => {
    try {
      if (isCloudMode) {
        await deleteMenu(menuId);
        await onDataChanged();
      } else {
        onLocalDeleteMenu(menuId);
      }
      showToast('Menu dihapus.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    }
  };

  const handleReplyComment = async (commentId: string) => {
    const text = (replyDrafts[commentId] || '').trim();
    if (!text) return;
    try {
      if (isCloudMode) {
        await replyCommentAsSppg(commentId, text);
        await loadAdminQueues();
      } else {
        onLocalReplyComment(commentId, text);
      }
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
      showToast('Balasan resmi SPPG ditambahkan.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengirim balasan.');
    }
  };

  const handleToggleCommentVisibility = async (c: CommentItem) => {
    const next = c.status === 'visible' ? 'hidden' : 'visible';
    try {
      if (isCloudMode) {
        await setCommentVisibility(c.id, next);
        await loadAdminQueues();
      } else {
        onLocalToggleComment(c.id, next);
      }
      showToast(next === 'hidden' ? 'Komentar disembunyikan.' : 'Komentar ditampilkan kembali.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengubah status komentar.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      if (isCloudMode) {
        await removeComment(commentId);
        await loadAdminQueues();
      } else {
        onLocalDeleteComment(commentId);
      }
      showToast('Komentar dihapus.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menghapus komentar.');
    }
  };

  const handleSaveTicket = async (ticketCode: string) => {
    setSavingTicketId(ticketCode);
    const nextStatus = ticketStatuses[ticketCode] || 'Sedang Dicek';
    const nextNote = ticketNotes[ticketCode] || '';
    try {
      if (isCloudMode) {
        await updateIncidentTicket(ticketCode, nextStatus, nextNote);
        await loadAdminQueues();
      } else {
        onLocalUpdateTicket(ticketCode, nextStatus, nextNote);
      }
      showToast(`Tiket ${ticketCode} diperbarui.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memperbarui tiket.');
    } finally {
      setSavingTicketId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setAuthError('');
    try {
      let pinHash = sppgUnit.classPinHash;
      if (requirePin && newClassPin.trim()) {
        pinHash = await hashClassPin(sppgUnit.sppgId, newClassPin.trim());
      }
      if (requirePin && !pinHash) {
        setAuthError('Isi PIN Kelas baru sebelum mengaktifkan fitur PIN Kelas.');
        setSavingSettings(false);
        return;
      }

      const parsedSchools = servedSchoolsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (parsedSchools.length === 0) {
        setAuthError('Masukkan minimal 1 nama sekolah yang dilayani unit SPPG ini.');
        setSavingSettings(false);
        return;
      }

      const blacklistWords = blacklistText
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 50);

      const updatedUnit: SppgUnit = {
        ...sppgUnit,
        sppgId: sppgUnit.sppgId,
        slug: unitSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-'),
        name: unitName,
        schoolName: parsedSchools[0],
        servedSchools: parsedSchools,
        address: unitAddress,
        requireClassPin: requirePin,
        classPinHash: requirePin ? pinHash : undefined,
        blacklistWords,
      };

      if (isCloudMode) {
        await saveSppgUnitSettings(updatedUnit);
        await onDataChanged();
      } else {
        onLocalUpdateUnit(updatedUnit);
      }
      setNewClassPin('');
      showToast('Pengaturan unit SPPG berhasil disimpan.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-md mx-auto py-8 space-y-3" aria-live="polite" aria-label="Memeriksa sesi admin">
        <div className="h-5 w-1/2 flat-shimmer" />
        <div className="h-4 w-3/4 flat-shimmer" />
      </div>
    );
  }

  if (role === 'viewers' && !user) {
    return (
      <div className="max-w-3xl mx-auto space-y-8 flat-slide-up">
        <div className="pb-6 border-b border-[#8CC5DF] flex items-start gap-4">
          <div className="w-12 h-12 rounded-[2px] bg-[#1B4965] text-[#BEE9E8] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5FA8D3]">
              Pengaturan Peran Akses SiMBG Banjarnegara
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#1B4965] font-display text-balance">
              Pilih Peran: Admin, SPPG, atau Viewers
            </h1>
            <p className="text-sm text-[#35607A] leading-relaxed">
              Setiap peran memiliki akses yang berbeda: <strong>Viewers</strong> melihat langsung Menu Hari Ini, <strong>SPPG</strong> mengelola menu & tiket dapurnya sendiri, dan <strong>Admin</strong> memantau statistik papan menu seluruh SPPG Kabupaten Banjarnegara.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-[#CAE9FF]">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5FA8D3]">Peran 1 · Viewers</p>
            <h2 className="text-lg font-bold text-[#1B4965] font-display">Siswa, Orang Tua & Publik</h2>
            <p className="text-xs text-[#35607A] leading-relaxed">
              Beranda langsung menampilkan Menu Hari Ini beserta foto, reaksi cepat, komentar, dan pelaporan kendala.
            </p>
            <button
              type="button"
              onClick={onExitToViewers}
              className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs inline-flex items-center gap-2"
            >
              <span>Buka Tampilan Viewers</span>
            </button>
          </div>

          <div className="space-y-3 md:pl-6 md:border-l md:border-[#CAE9FF]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5FA8D3]">Peran 2 · Admin</p>
            <h2 className="text-lg font-bold text-[#1B4965] font-display">Admin Kab. Banjarnegara</h2>
            <p className="text-xs text-[#35607A] leading-relaxed">
              Melihat status papan menu lintas SPPG (Menu Terbit, Foto Asli, Reaksi Siswa), seluruh laporan kendala, dan mengelola semua unit.
            </p>
            <button
              type="button"
              onClick={handleEnterRoleAdmin}
              className="min-h-[44px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Masuk sebagai Admin</span>
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#5FA8D3]">Peran 3 · SPPG</p>
              <h2 className="text-lg font-bold text-[#1B4965] font-display">
                Pilih Akun Unit Dapur SPPG ({allUnits.length} Unit)
              </h2>
              <p className="text-xs text-[#35607A] mt-0.5">
                Hanya unit SPPG berstatus <strong>Terverifikasi Admin</strong> yang dapat masuk mengelola menu agar informasi sekolah tetap tepercaya.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowRegisterSppg((prev) => !prev);
                setAuthError('');
                setRegSuccessMsg('');
              }}
              className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
              <span>{showRegisterSppg ? 'Tutup Form Pengajuan' : 'Ajukan Verifikasi Akun SPPG Baru'}</span>
            </button>
          </div>

          {regSuccessMsg && (
            <div
              role="status"
              className="border border-[#62B6CB] bg-[#ECF6FF] text-[#1B4965] text-xs font-semibold px-3.5 py-2.5 flex items-start gap-2 rounded-[2px]"
            >
              <Clock className="w-4 h-4 text-[#5FA8D3] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{regSuccessMsg}</span>
            </div>
          )}

          {showRegisterSppg && (
            <form
              onSubmit={handleRegisterSppgSubmit}
              className="border border-[#62B6CB] bg-[#ECF6FF]/65 p-4 sm:p-5 space-y-4 rounded-[2px]"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#1B4965] font-display">
                  Pendaftaran Akun Dapur SPPG (Menunggu Verifikasi Admin)
                </p>
                <p className="text-xs text-[#35607A]">
                  Data unit dan PIC akan diperiksa terlebih dahulu oleh Admin Kab. Banjarnegara sebelum akun SPPG aktif.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Nama Unit SPPG *</span>
                  <input
                    type="text"
                    required
                    value={regUnitName}
                    onChange={(e) => setRegUnitName(e.target.value)}
                    placeholder="Contoh: SPPG Karangkobar 02"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#1B4965]">
                    Daftar Sekolah Dilayani * (pisahkan baris baru atau koma jika lebih dari 1 sekolah)
                  </span>
                  <textarea
                    rows={2}
                    required
                    value={regSchoolsText}
                    onChange={(e) => setRegSchoolsText(e.target.value)}
                    placeholder={'SMA Negeri 1 Karangkobar\nSMP Negeri 1 Karangkobar\nSD Negeri 1 Karangkobar'}
                    className="w-full px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Kecamatan</span>
                  <input
                    type="text"
                    value={regDistrict}
                    onChange={(e) => setRegDistrict(e.target.value)}
                    placeholder="Contoh: Kec. Karangkobar"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Alamat Dapur SPPG</span>
                  <input
                    type="text"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Jl. Raya Karangkobar Km. 2, Kab. Banjarnegara"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">Nama PIC / Kepala Dapur *</span>
                  <input
                    type="text"
                    required
                    value={regPicName}
                    onChange={(e) => setRegPicName(e.target.value)}
                    placeholder="Nama lengkap penanggung jawab"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#1B4965]">No. HP / WhatsApp PIC *</span>
                  <input
                    type="tel"
                    required
                    value={regPicContact}
                    onChange={(e) => setRegPicContact(e.target.value)}
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterSppg(false)}
                  className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kirim untuk Verifikasi Admin</span>
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[#CAE9FF]">
            {allUnits.map((unit) => {
              const isVerified = unit.verificationStatus === 'verified';
              const isSuspended = unit.verificationStatus === 'suspended';

              return (
                <div
                  key={unit.sppgId}
                  className="py-4 first:pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#35607A]">
                      <Building2 className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                      <span>{unit.sppgId}</span>
                      {unit.district && (
                        <span className="px-1.5 py-0.5 bg-[#ECF6FF] font-sans font-semibold text-[#1B4965]">
                          {unit.district}
                        </span>
                      )}
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#BEE9E8] font-sans font-bold text-[#1B4965]">
                          <BadgeCheck className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                          <span>Terverifikasi Admin</span>
                        </span>
                      ) : isSuspended ? (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] font-sans font-bold text-[#9E1C1C]">
                          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Akses Ditangguhkan</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF4E6] font-sans font-bold text-[#9A4B00]">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Menunggu Verifikasi Admin</span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#1B4965]">{unit.name}</p>
                    <p className="text-xs text-[#35607A] truncate">
                      {getUnitServedSchools(unit).length} sekolah ({getUnitServedSchools(unit).join(', ')})
                      {unit.picName ? ` · PIC: ${unit.picName}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleEnterRoleSppg(unit.sppgId)}
                    className={`min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 active:scale-95 transition-transform duration-150 ${
                      isVerified
                        ? 'flat-btn-outline'
                        : 'border border-[#CAE9FF] bg-[#ECF6FF]/60 text-[#35607A] rounded-[2px]'
                    }`}
                  >
                    {isVerified ? (
                      <>
                        <LogIn className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
                        <span>Masuk SPPG {unit.name}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 text-[#9A4B00]" aria-hidden="true" />
                        <span>{isSuspended ? 'Ditangguhkan' : 'Menunggu Verifikasi'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {authError && (
          <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#C92A2A] rounded-[2px] px-3 py-2 font-semibold">
            {authError}
          </p>
        )}

        <div className="pt-4 border-t border-[#8CC5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#35607A]">
            Atau gunakan autentikasi Google untuk sinkronisasi Firestore Cloud:
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleLoginCloud}
            className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
            <span>{signingIn ? 'Menghubungkan...' : 'Login Google Admin'}</span>
          </button>
        </div>
      </div>
    );
  }

  const flaggedCount = activeComments.filter((c) => c.flagCount > 0 || c.status === 'hidden').length;
  const openTicketsCount = activeReports.filter((r) => r.status !== 'Selesai Ditindaklanjuti').length;

  const filteredComments = activeComments.filter((c) => {
    if (commentFilter === 'private') return c.visibility === 'sppg_only';
    if (commentFilter === 'flagged') return c.flagCount > 0;
    if (commentFilter === 'hidden') return c.status === 'hidden';
    return true;
  });

  const priorityReportsCount = activeReports.filter(
    (r) => getEffectiveIncidentPriority(r) === 'prioritas',
  ).length;
  const evaluasiReportsCount = activeReports.filter(
    (r) => getEffectiveIncidentPriority(r) === 'evaluasi',
  ).length;

  const filteredReports = [...activeReports]
    .filter((r) => {
      if (reportFilter === 'all') return true;
      return getEffectiveIncidentPriority(r) === reportFilter;
    })
    .sort((a, b) => {
      const pA = getEffectiveIncidentPriority(a) === 'prioritas' ? 0 : 1;
      const pB = getEffectiveIncidentPriority(b) === 'prioritas' ? 0 : 1;
      if (pA !== pB) return pA - pB;
      const statusOrder: Record<IncidentStatus, number> = {
        'Menunggu Dicek': 0,
        'Sedang Dicek': 1,
        'Selesai Ditindaklanjuti': 2,
      };
      return statusOrder[a.status] - statusOrder[b.status];
    });

  const pendingUnitsCount = allUnits.filter((u) => u.verificationStatus === 'pending').length;
  const verifiedUnitsCount = allUnits.filter((u) => u.verificationStatus === 'verified').length;
  const suspendedUnitsCount = allUnits.filter((u) => u.verificationStatus === 'suspended').length;

  const sortedAdminUnits = [...allUnits].sort((a, b) => {
    const rank = (s?: SppgVerificationStatus) =>
      s === 'pending' ? 0 : s === 'suspended' ? 1 : 2;
    return rank(a.verificationStatus) - rank(b.verificationStatus);
  });

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; count?: number }[] = [
    ...(role === 'admin'
      ? [
          {
            id: 'ringkasan' as const,
            label: 'Ringkasan & Verifikasi SPPG',
            icon: <Building2 className="w-4 h-4" aria-hidden="true" />,
            count: pendingUnitsCount > 0 ? pendingUnitsCount : allUnits.length,
          },
        ]
      : []),
    { id: 'menu', label: 'Kelola Menu', icon: <Utensils className="w-4 h-4" aria-hidden="true" />, count: menus.length },
    { id: 'komentar', label: 'Moderasi Komentar', icon: <MessageSquare className="w-4 h-4" aria-hidden="true" />, count: flaggedCount || undefined },
    { id: 'laporan', label: 'Tiket Laporan', icon: <Flag className="w-4 h-4" aria-hidden="true" />, count: openTicketsCount || undefined },
    { id: 'pengaturan', label: 'Pengaturan & QR', icon: <Settings className="w-4 h-4" aria-hidden="true" /> },
  ];

  const statsMenus = role === 'admin' ? allMenus : menus;
  const activeStatsMenu = statsMenus[0] || null;

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-[#8CC5DF] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#35607A]">
            <span className="px-2 py-0.5 bg-[#BEE9E8] font-bold text-[#1B4965]">
              {role === 'admin'
                ? isCloudMode
                  ? 'Peran: Admin Cloud'
                  : 'Peran: Admin Kab. Banjarnegara'
                : 'Peran: SPPG'}
            </span>
            {role === 'sppg' && sppgUnit.verificationStatus === 'verified' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#ECF6FF] text-[#1B4965] font-bold rounded-[2px]">
                <BadgeCheck className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                <span>Terverifikasi Admin</span>
              </span>
            )}
            <span className="font-mono">{role === 'admin' ? `${allUnits.length} Unit SPPG` : sppgUnit.sppgId}</span>
            {user?.email && (
              <>
                <span aria-hidden="true">·</span>
                <span>{user.email}</span>
              </>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#1B4965] font-display">
            {role === 'admin'
              ? `Admin Portal MBG Banjarnegara · Fokus: ${sppgUnit.name}`
              : `${sppgUnit.name} · ${getUnitServedSchools(sppgUnit).length} Sekolah Dilayani`}
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="admin-unit-switcher" className="sr-only">
              Pilih Unit SPPG
            </label>
            <select
              id="admin-unit-switcher"
              value={sppgUnit.sppgId}
              onChange={(e) => onSelectAdminUnit(e.target.value)}
              className="min-h-[44px] px-3 py-2 flat-input text-xs font-semibold"
            >
              {allUnits.map((u) => (
                <option key={u.sppgId} value={u.sppgId}>
                  Unit: {u.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleExitRole()}
            className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
            <span>Ganti Peran</span>
          </button>
        </div>
      </div>

      <HeroOverviewCard
        menus={statsMenus}
        activeMenu={activeStatsMenu}
        scopeTitle={
          role === 'admin'
            ? 'Status Papan Menu · Seluruh SPPG Banjarnegara'
            : `Status Papan Menu · ${sppgUnit.name}`
        }
      />

      {isCloudMode && menus.length === 0 && (
        <div className="bg-[#BEE9E8] border border-[#62B6CB] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#1B4965]">Database Cloud Unit Masih Kosong</p>
            <p className="text-xs text-[#35607A]">
              Terbitkan unit SPPG dan 4 menu contoh ke Firestore agar dapat dikelola secara cloud.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedInitial}
            className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>{seeding ? 'Menerbitkan...' : 'Publikasikan 4 Menu Contoh'}</span>
          </button>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[500] bg-[#1B4965] text-[#FFFFFF] border border-[#62B6CB] text-xs sm:text-sm font-semibold px-4 py-3 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#BEE9E8] shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {authError && (
        <div role="alert" className="rounded-[2px] border border-[#C92A2A] bg-[#FDECEC] text-[#9E1C1C] text-xs font-semibold px-4 py-3">
          {authError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <aside aria-label="Menu Admin SPPG" className="lg:col-span-3 -mx-4 px-4 lg:mx-0 lg:px-0 pb-3 border-b border-[#CAE9FF] lg:pb-0 lg:border-b-0 lg:pr-5 lg:border-r lg:border-[#CAE9FF] flex lg:flex-col gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B4965] text-[#FFFFFF]'
                    : 'text-[#1B4965] hover:bg-[#ECF6FF]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono tabular-nums text-xs px-2 py-0.5 rounded-[2px] ${
                      active
                        ? 'bg-[#BEE9E8] text-[#1B4965]'
                        : 'bg-[#ECF6FF] text-[#1B4965]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-8 min-w-0">
          {activeTab === 'ringkasan' && role === 'admin' && (
            <div className="space-y-5">
              <div className="pb-3 border-b border-[#8CC5DF] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#1B4965] font-display">
                      Verifikasi & Rekap Unit SPPG Kab. Banjarnegara
                    </h2>
                    <p className="text-xs text-[#35607A]">
                      Setujui verifikasi akun SPPG baru agar unit resmi dapat menerbitkan menu, atau tangguhkan akun bila diperlukan.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#BEE9E8] font-bold text-[#1B4965]">
                    <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{verifiedUnitsCount}</span>
                    <span>Terverifikasi</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#FEF4E6] font-bold text-[#9A4B00]">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{pendingUnitsCount}</span>
                    <span>Menunggu Verifikasi</span>
                  </span>
                  {suspendedUnitsCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#FDECEC] font-bold text-[#9E1C1C]">
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="font-mono tabular-nums">{suspendedUnitsCount}</span>
                      <span>Ditangguhkan</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[#CAE9FF]">
                {sortedAdminUnits.map((unit) => {
                  const unitMenus = allMenus.filter((m) => m.sppgId === unit.sppgId);
                  const unitPhotos = unitMenus.filter(
                    (m) => m.stage === 'photo_ready' && m.photoUrls.length > 0,
                  ).length;
                  const unitReactions = unitMenus.reduce(
                    (s, m) =>
                      s +
                      (m.reactionCounts?.enak || 0) +
                      (m.reactionCounts?.porsi_pas || 0) +
                      (m.reactionCounts?.kurang_pas || 0) +
                      (m.reactionCounts?.gasabar || 0),
                    0,
                  );
                  const unitOpenTickets = allReports.filter(
                    (r) => r.sppgId === unit.sppgId && r.status !== 'Selesai Ditindaklanjuti',
                  ).length;
                  const isVerified = unit.verificationStatus === 'verified';
                  const isSuspended = unit.verificationStatus === 'suspended';

                  return (
                    <div
                      key={unit.sppgId}
                      className={`py-4 first:pt-0 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        unit.verificationStatus === 'pending' ? 'bg-[#FEF4E6]/35 px-3 -mx-3 rounded-[2px]' : ''
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#35607A]">
                          <span className="font-bold text-[#1B4965]">{unit.name}</span>
                          {isVerified ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#BEE9E8] font-bold text-[#1B4965]">
                              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Terverifikasi</span>
                            </span>
                          ) : isSuspended ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] font-bold text-[#9E1C1C]">
                              <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Ditangguhkan</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF4E6] font-bold text-[#9A4B00]">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Menunggu Verifikasi</span>
                            </span>
                          )}
                          {unit.district && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{unit.district}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{unitMenus.length} menu</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{unitPhotos} foto asli</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{unitReactions} reaksi</span>
                          {unitOpenTickets > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#9E1C1C]">
                                {unitOpenTickets} tiket aktif
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#1B4965]">
                          {getUnitServedSchools(unit).length} Sekolah Dilayani:{' '}
                          <span className="font-normal text-[#35607A]">
                            {getUnitServedSchools(unit).join(', ')}
                          </span>
                        </p>
                        {(unit.picName || unit.picContact || unit.verifiedBy) && (
                          <p className="text-xs text-[#35607A]">
                            {unit.picName ? `PIC: ${unit.picName}` : ''}
                            {unit.picContact ? ` (${unit.picContact})` : ''}
                            {isVerified && unit.verifiedBy ? ` · Disetujui oleh ${unit.verifiedBy}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isVerified ? (
                          <button
                            type="button"
                            onClick={() => handleVerifyUnitStatus(unit, 'verified')}
                            className="min-h-[44px] px-4 py-2 flat-btn-primary text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                            <span>Verifikasi & Aktifkan</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleVerifyUnitStatus(unit, 'suspended')}
                            className="min-h-[44px] px-3.5 py-2 border border-[#CAE9FF] text-xs font-semibold text-[#9A4B00] hover:bg-[#FEF4E6] rounded-[2px] whitespace-nowrap"
                          >
                            Tangguhkan
                          </button>
                        )}
                        {!isVerified && !isSuspended && (
                          <button
                            type="button"
                            onClick={() => handleVerifyUnitStatus(unit, 'suspended')}
                            className="min-h-[44px] px-3.5 py-2 border border-[#C92A2A] text-xs font-semibold text-[#9E1C1C] hover:bg-[#FDECEC] rounded-[2px] whitespace-nowrap"
                          >
                            Tolak
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectAdminUnit(unit.sppgId);
                            setActiveTab('menu');
                          }}
                          className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs whitespace-nowrap"
                        >
                          Kelola Unit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'menu' && (
            <div className="space-y-8">
              <form
                onSubmit={handleSaveMenu}
                className="pb-8 border-b border-[#8CC5DF] space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#8CC5DF]">
                  <div>
                    <h2 className="text-base font-bold text-[#1B4965] font-display">
                      {editingMenu ? `Edit & Unggah Foto Asli (${editingMenu.date})` : 'Buat Jadwal Menu Baru'}
                    </h2>
                    <p className="text-xs text-[#35607A]">
                      Tanpa foto = Tahap 1 (Jadwal Menu). Dengan 1 sampai 3 foto = otomatis Tahap 2 (Foto Asli Tersedia).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {menus.length > 0 && !editingMenu && (
                      <>
                        <label htmlFor="admin-template-select" className="sr-only">
                          Gunakan menu sebelumnya sebagai template
                        </label>
                        <select
                          id="admin-template-select"
                          value=""
                          onChange={(e) => {
                            const found = menus.find((m) => m.id === e.target.value);
                            if (found) loadMenuIntoEditor(found, true);
                          }}
                          className="min-h-[44px] px-3 py-2 flat-input text-xs font-semibold"
                        >
                          <option value="">Gunakan Menu Sebelumnya (Template)</option>
                          {menus.slice(0, 10).map((m) => (
                            <option key={m.id} value={m.id}>
                              Salin: {m.date} ({m.title})
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    {editingMenu && (
                      <button
                        type="button"
                        onClick={resetMenuForm}
                        className="min-h-[44px] px-4 flat-btn-outline text-xs text-[#1B4965]"
                      >
                        Batal Edit
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="admin-menu-date" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Tanggal Menu *
                    </label>
                    <input
                      id="admin-menu-date"
                      type="date"
                      required
                      value={menuDate}
                      disabled={Boolean(editingMenu)}
                      onChange={(e) => setMenuDate(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input font-mono text-sm disabled:bg-[#ECF6FF]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="admin-menu-title" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Nama atau Judul Menu Utama *
                    </label>
                    <input
                      id="admin-menu-title"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="Contoh: Paket Ayam Teriyaki & Tumis Buncis"
                      value={menuTitle}
                      onChange={(e) => setMenuTitle(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-menu-components" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Komponen Lauk & Hidangan * (pisahkan dengan koma)
                  </label>
                  <input
                    id="admin-menu-components"
                    type="text"
                    required
                    placeholder="Nasi Putih, Ayam Teriyaki, Tumis Buncis Wortel, Pisang Ambon"
                    value={menuComponentsText}
                    onChange={(e) => setMenuComponentsText(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-[#ECF6FF] border border-[#CAE9FF] rounded-[2px]">
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#1B4965]">
                      Porsi Besar (SMP / SMA / SMK & SD Kls 4–6)
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="admin-menu-calories" className="block text-[11px] font-bold text-[#35607A] mb-1">
                          Kalori (kkal)
                        </label>
                        <input
                          id="admin-menu-calories"
                          type="number"
                          min={0}
                          max={3000}
                          placeholder="640"
                          value={menuCalories}
                          onChange={(e) => setMenuCalories(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-menu-protein" className="block text-[11px] font-bold text-[#35607A] mb-1">
                          Protein (gram)
                        </label>
                        <input
                          id="admin-menu-protein"
                          type="number"
                          min={0}
                          max={300}
                          placeholder="29"
                          value={menuProtein}
                          onChange={(e) => setMenuProtein(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-large-serving" className="block text-[11px] font-bold text-[#35607A] mb-1">
                        Takaran Porsi Besar (Opsional)
                      </label>
                      <input
                        id="admin-large-serving"
                        type="text"
                        maxLength={140}
                        placeholder="Nasi 150 g, Ayam 80 g, Sayur 65 g"
                        value={largeServingNotes}
                        onChange={(e) => setLargeServingNotes(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#1B4965]">
                      Porsi Kecil (PAUD / TK & SD Kls 1–3)
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="admin-small-calories" className="block text-[11px] font-bold text-[#35607A] mb-1">
                          Kalori (kkal)
                        </label>
                        <input
                          id="admin-small-calories"
                          type="number"
                          min={0}
                          max={3000}
                          placeholder="435"
                          value={smallCalories}
                          onChange={(e) => setSmallCalories(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label htmlFor="admin-small-protein" className="block text-[11px] font-bold text-[#35607A] mb-1">
                          Protein (gram)
                        </label>
                        <input
                          id="admin-small-protein"
                          type="number"
                          min={0}
                          max={300}
                          placeholder="20"
                          value={smallProtein}
                          onChange={(e) => setSmallProtein(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="admin-small-serving" className="block text-[11px] font-bold text-[#35607A] mb-1">
                        Takaran Porsi Kecil (Opsional)
                      </label>
                      <input
                        id="admin-small-serving"
                        type="text"
                        maxLength={140}
                        placeholder="Nasi 100 g, Ayam 55 g, Sayur 45 g"
                        value={smallServingNotes}
                        onChange={(e) => setSmallServingNotes(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 flat-input text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-menu-allergens" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Peringatan Alergen (pisahkan dengan koma)
                  </label>
                  <input
                    id="admin-menu-allergens"
                    type="text"
                    placeholder="Kedelai, Telur, Kacang"
                    value={menuAllergensText}
                    onChange={(e) => setMenuAllergensText(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="admin-menu-notes" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Catatan Dapur (Opsional)
                  </label>
                  <input
                    id="admin-menu-notes"
                    type="text"
                    maxLength={300}
                    placeholder="Contoh: Disajikan hangat pukul 10.00 WIB, tanpa cabai pedas."
                    value={menuNotes}
                    onChange={(e) => setMenuNotes(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>

                <div className="space-y-2.5 pt-3 border-t border-[#8CC5DF]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#1B4965]">
                      Foto Asli Makanan (Tahap 2 · Maksimal 3 foto, otomatis &lt; 500 KB)
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[#35607A]">
                      {menuPhotos.length}/3 foto
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {menuPhotos.map((url, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-[4/3] rounded-[2px] overflow-hidden border border-[#8CC5DF] bg-[#ECF6FF]"
                      >
                        <img
                          src={url}
                          alt={`Foto menu ${idx + 1}`}
                          width={320}
                          height={240}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setMenuPhotos((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label={`Hapus foto ${idx + 1}`}
                          className="absolute top-1.5 right-1.5 min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}

                    {menuPhotos.length < 3 && (
                      <div className="aspect-[4/3] grid grid-rows-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraOpen(true)}
                          disabled={uploadingMenuPhoto}
                          className="rounded-[2px] border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex items-center justify-center gap-1.5 px-2 text-center"
                        >
                          <Camera className="w-4 h-4 text-[#5FA8D3] shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#1B4965]">Ambil Foto</span>
                        </button>

                        <label
                          htmlFor="admin-menu-photo-upload"
                          className="rounded-[2px] border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer px-2 text-center"
                        >
                          <input
                            id="admin-menu-photo-upload"
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleUploadMenuPhotos}
                            className="hidden"
                          />
                          <Upload className="w-4 h-4 text-[#1B4965] shrink-0" aria-hidden="true" />
                          <span className="text-xs font-bold text-[#1B4965]">
                            {uploadingMenuPhoto ? 'Mengompres...' : 'Unggah Galeri'}
                          </span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingMenu || uploadingMenuPhoto}
                    className="min-h-[44px] px-6 py-2.5 flat-btn-primary text-sm inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {savingMenu
                        ? 'Menyimpan...'
                        : editingMenu
                          ? 'Simpan Perubahan Menu'
                          : menuPhotos.length > 0
                            ? 'Terbitkan Menu dan Foto Asli'
                            : 'Terbitkan Jadwal Menu (Tahap 1)'}
                    </span>
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                <div className="pb-3 border-b border-[#8CC5DF] flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1B4965] font-display">Daftar Menu {sppgUnit.name}</h3>
                  <span className="text-xs text-[#35607A] font-mono tabular-nums">{menus.length} menu</span>
                </div>
                {menus.length === 0 ? (
                  <p className="py-8 text-center text-sm text-[#35607A]">Belum ada menu terpublikasi.</p>
                ) : (
                  <div className="divide-y divide-[#CAE9FF]">
                    {menus.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#ECF6FF] transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-16 h-12 rounded-[2px] overflow-hidden bg-[#ECF6FF] border border-[#8CC5DF] shrink-0 flex items-center justify-center">
                            {m.photoUrls.length > 0 ? (
                              <img
                                src={m.photoUrls[0]}
                                alt={m.title}
                                width={64}
                                height={48}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs text-[#35607A]">
                              <span className="font-mono font-bold text-[#1B4965]">{m.date}</span>
                              <span aria-hidden="true">·</span>
                              <span className={m.stage === 'photo_ready' ? 'text-[#1B4965] font-bold' : 'text-[#5FA8D3] font-bold'}>
                                {m.stage === 'photo_ready' ? `Foto Asli (${m.photoUrls.length})` : 'Tahap 1: Jadwal'}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-[#1B4965] truncate">{m.title}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => loadMenuIntoEditor(m, false)}
                            className="min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#5FA8D3]" aria-hidden="true" />
                            <span>{m.stage === 'scheduled' ? 'Unggah Foto Asli' : 'Edit'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMenu(m.id)}
                            aria-label={`Hapus menu ${m.title}`}
                            className="min-h-[44px] min-w-[44px] flat-btn-outline text-[#1B4965] hover:border-[#C92A2A] hover:text-[#9E1C1C] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'komentar' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#8CC5DF]">
                <div>
                  <h2 className="text-base font-bold text-[#1B4965] font-display">Moderasi Komentar · {sppgUnit.name}</h2>
                  <p className="text-xs text-[#35607A]">
                    Komentar dengan 3 laporan atau lebih otomatis disembunyikan hingga ditinjau petugas.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 flat-surface-muted self-start">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'private', label: 'Privat SPPG' },
                      { id: 'flagged', label: 'Ditandai' },
                      { id: 'hidden', label: 'Tersembunyi' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={commentFilter === f.id}
                      onClick={() => setCommentFilter(f.id)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[2px] text-xs font-semibold transition-colors ${
                        commentFilter === f.id
                          ? 'bg-[#1B4965] text-[#FFFFFF]'
                          : 'text-[#35607A] hover:text-[#1B4965]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingAdminData ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="h-16 flat-shimmer" />
                  <div className="h-16 flat-shimmer" />
                </div>
              ) : filteredComments.length === 0 ? (
                <p className="text-sm text-[#35607A] py-8 text-center flat-surface-muted border-dashed">
                  Tidak ada komentar pada filter ini.
                </p>
              ) : (
                <div className="divide-y divide-[#8CC5DF]">
                  {filteredComments.map((c) => (
                    <div
                      key={c.id}
                      className={`py-4 first:pt-0 last:pb-0 space-y-3 ${
                        c.status === 'hidden' ? 'bg-[#FEF4E6] px-4 rounded-[2px] my-2 border border-[#D97706]' : ''
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#1B4965]">{c.nickname}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#35607A]">{c.className}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#35607A] font-mono">{formatTimestamp(c.createdAt)}</span>
                          {c.flagCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#9E1C1C] font-mono tabular-nums">
                                {c.flagCount} laporan
                              </span>
                            </>
                          )}
                          {c.visibility === 'sppg_only' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="px-1.5 py-0.5 bg-[#ECF6FF] border border-[#62B6CB] font-bold text-[#1B4965]">
                                Privat SPPG
                              </span>
                            </>
                          )}
                          {c.status === 'hidden' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[#9A4B00]">Tersembunyi</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleCommentVisibility(c)}
                            className="min-h-[44px] px-4 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center gap-1.5"
                          >
                            {c.status === 'visible' ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Sembunyikan</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Tampilkan</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            className="min-h-[44px] px-4 flat-btn-outline text-[#1B4965] hover:border-[#C92A2A] hover:text-[#9E1C1C] text-xs inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-[#1B4965] max-w-[72ch]">{c.content}</p>

                      {c.photoUrl && (
                        <a
                          href={c.photoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block rounded-[2px] overflow-hidden border border-[#8CC5DF] bg-[#ECF6FF]"
                        >
                          <img
                            src={c.photoUrl}
                            alt={`Lampiran foto komentar ${c.nickname}`}
                            width={120}
                            height={120}
                            loading="lazy"
                            className="w-28 h-28 object-cover"
                          />
                        </a>
                      )}

                      {c.adminReplyText && (
                        <div className="p-3.5 rounded-[2px] bg-[#BEE9E8] border border-[#62B6CB] text-xs text-[#1B4965]">
                          <strong className="text-[#1B4965]">Balasan {sppgUnit.name}:</strong> {c.adminReplyText}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <label htmlFor={`reply-${c.id}`} className="sr-only">
                          Balasan resmi SPPG untuk {c.nickname}
                        </label>
                        <input
                          id={`reply-${c.id}`}
                          type="text"
                          placeholder={`Tulis balasan resmi sebagai ${sppgUnit.name}...`}
                          value={replyDrafts[c.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                          className="flex-1 min-h-[44px] px-3 py-2 flat-input text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplyComment(c.id)}
                          className="min-h-[44px] px-5 flat-btn-primary text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Balas</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'laporan' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#8CC5DF]">
                <div>
                  <h2 className="text-base font-bold text-[#1B4965] font-display">
                    Antrean Tiket Kendala · {sppgUnit.name}
                  </h2>
                  <p className="text-xs text-[#35607A]">
                    Laporan dipisahkan antara Kendala Prioritas dan Bahan Evaluasi. Pembaruan langsung terlihat di Lacak Tiket.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 flat-surface-muted self-start">
                  {(
                    [
                      { id: 'all', label: `Semua (${activeReports.length})` },
                      { id: 'prioritas', label: `Prioritas (${priorityReportsCount})` },
                      { id: 'evaluasi', label: `Bahan Evaluasi (${evaluasiReportsCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={reportFilter === f.id}
                      onClick={() => setReportFilter(f.id)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-[2px] text-xs font-semibold transition-colors whitespace-nowrap ${
                        reportFilter === f.id
                          ? 'bg-[#1B4965] text-[#FFFFFF]'
                          : 'text-[#35607A] hover:text-[#1B4965]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingAdminData ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="h-24 flat-shimmer" />
                  <div className="h-24 flat-shimmer" />
                </div>
              ) : filteredReports.length === 0 ? (
                <p className="text-sm text-[#35607A] py-8 text-center flat-surface-muted border-dashed">
                  {activeReports.length === 0
                    ? 'Belum ada laporan kendala makanan masuk untuk unit ini.'
                    : 'Tidak ada laporan pada filter ini.'}
                </p>
              ) : (
                <div className="divide-y divide-[#8CC5DF]">
                  {filteredReports.map((r) => {
                    const effectivePriority = getEffectiveIncidentPriority(r);
                    return (
                      <div key={r.ticketCode} className="py-5 first:pt-0 last:pb-0 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-bold px-2 py-0.5 rounded-[2px] border ${
                                effectivePriority === 'prioritas'
                                  ? 'bg-[#FDECEC] border-[#C92A2A] text-[#9E1C1C]'
                                  : 'bg-[#BEE9E8] border-[#62B6CB] text-[#1B4965]'
                              }`}
                            >
                              {effectivePriority === 'prioritas'
                                ? 'Kendala Prioritas'
                                : 'Bahan Evaluasi'}
                            </span>
                            <span className="font-mono font-bold text-[#1B4965]">{r.ticketCode}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#5FA8D3]">{r.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#35607A]">
                              {r.nickname} ({r.className})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#35607A] font-mono">{formatTimestamp(r.createdAt)}</span>
                          </div>
                          <span
                            className={`text-xs font-semibold px-2.5 py-1 rounded-[2px] border self-start sm:self-auto ${
                              r.status === 'Selesai Ditindaklanjuti'
                                ? 'bg-[#BEE9E8] border-[#62B6CB] text-[#1B4965]'
                                : r.status === 'Sedang Dicek'
                                  ? 'bg-[#FEF4E6] border-[#D97706] text-[#9A4B00]'
                                  : 'bg-[#FDECEC] border-[#C92A2A] text-[#9E1C1C]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="md:col-span-2 space-y-2">
                            <p className="text-xs text-[#35607A]">
                              Menu: <strong className="text-[#1B4965]">{r.menuTitle}</strong> ({r.menuDate})
                            </p>
                            <p className="text-sm text-[#1B4965] leading-relaxed max-w-[72ch]">{r.description}</p>
                          </div>
                          {r.photoUrl && (
                            <a
                              href={r.photoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="block rounded-[2px] overflow-hidden border border-[#8CC5DF] bg-[#ECF6FF]"
                            >
                              <img
                                src={r.photoUrl}
                                alt={`Bukti ${r.ticketCode}`}
                                width={320}
                                height={180}
                                loading="lazy"
                                className="w-full h-32 object-cover"
                              />
                            </a>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 items-start">
                          <div>
                            <label
                              htmlFor={`status-${r.ticketCode}`}
                              className="block text-xs font-bold text-[#1B4965] mb-1"
                            >
                              Status Penanganan
                            </label>
                            <select
                              id={`status-${r.ticketCode}`}
                              value={ticketStatuses[r.ticketCode] || r.status}
                              onChange={(e) =>
                                setTicketStatuses((prev) => ({
                                  ...prev,
                                  [r.ticketCode]: e.target.value as IncidentStatus,
                                }))
                              }
                              className="w-full min-h-[44px] px-3 py-2 flat-input text-xs font-semibold"
                            >
                              <option value="Menunggu Dicek">Menunggu Dicek</option>
                              <option value="Sedang Dicek">Sedang Dicek</option>
                              <option value="Selesai Ditindaklanjuti">Selesai Ditindaklanjuti</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label
                              htmlFor={`note-${r.ticketCode}`}
                              className="block text-xs font-bold text-[#1B4965] mb-1"
                            >
                              Catatan Tindak Lanjut SPPG
                            </label>
                            <textarea
                              id={`note-${r.ticketCode}`}
                              rows={2}
                              placeholder="Tulis tindakan perbaikan atau penggantian yang dilakukan tim SPPG..."
                              value={ticketNotes[r.ticketCode] ?? ''}
                              onChange={(e) =>
                                setTicketNotes((prev) => ({ ...prev, [r.ticketCode]: e.target.value }))
                              }
                              className="w-full px-3 py-2 flat-input text-xs"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={savingTicketId === r.ticketCode}
                            onClick={() => handleSaveTicket(r.ticketCode)}
                            className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs"
                          >
                            {savingTicketId === r.ticketCode ? 'Menyimpan...' : 'Simpan Status Tiket'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'pengaturan' && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
              <form
                onSubmit={handleSaveSettings}
                className="xl:col-span-2 space-y-4"
              >
                <h2 className="text-base font-bold text-[#1B4965] font-display pb-3 border-b border-[#8CC5DF]">
                  Pengaturan Profil & Keamanan {sppgUnit.name}
                </h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="sppg-unit-name" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Nama Unit SPPG *
                    </label>
                    <input
                      id="sppg-unit-name"
                      type="text"
                      required
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="sppg-school-name" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Daftar Sekolah Dilayani * (1 sekolah per baris atau pisahkan koma)
                    </label>
                    <textarea
                      id="sppg-school-name"
                      rows={3}
                      required
                      value={servedSchoolsText}
                      onChange={(e) => setServedSchoolsText(e.target.value)}
                      placeholder={'SMK Negeri 1 Bawang Banjarnegara\nSMP Negeri 2 Bawang\nSD Negeri 1 Pucang'}
                      className="w-full px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sppg-slug" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Slug URL Sekolah *
                    </label>
                    <input
                      id="sppg-slug"
                      type="text"
                      required
                      value={unitSlug}
                      onChange={(e) => setUnitSlug(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="sppg-address" className="block text-xs font-bold text-[#1B4965] mb-1">
                      Alamat Sekolah / Dapur
                    </label>
                    <input
                      id="sppg-address"
                      type="text"
                      value={unitAddress}
                      onChange={(e) => setUnitAddress(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  </div>
                </div>

                <div className="py-4 px-4 flat-surface-muted space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <label htmlFor="sppg-require-pin" className="text-sm font-bold text-[#1B4965] flex items-center gap-1.5">
                        <Lock className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
                        <span>Wajibkan PIN Kelas untuk Komentar</span>
                      </label>
                      <p className="text-xs text-[#35607A]">
                        Membatasi komentar hanya untuk siswa yang mengetahui PIN kelas.
                      </p>
                    </div>
                    <input
                      id="sppg-require-pin"
                      type="checkbox"
                      checked={requirePin}
                      onChange={(e) => setRequirePin(e.target.checked)}
                      className="w-5 h-5 accent-[#1B4965]"
                    />
                  </div>
                  {requirePin && (
                    <div>
                      <label htmlFor="sppg-new-pin" className="block text-xs font-bold text-[#1B4965] mb-1">
                        {sppgUnit.classPinHash ? 'Ubah PIN Kelas (kosongkan jika tetap)' : 'Atur PIN Kelas Baru *'}
                      </label>
                      <input
                        id="sppg-new-pin"
                        type="text"
                        maxLength={20}
                        placeholder="Masukkan PIN angka atau huruf"
                        value={newClassPin}
                        onChange={(e) => setNewClassPin(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 flat-input text-sm font-mono"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="sppg-blacklist" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Daftar Kata Terlarang (Blacklist, pisahkan dengan koma)
                  </label>
                  <textarea
                    id="sppg-blacklist"
                    rows={3}
                    value={blacklistText}
                    onChange={(e) => setBlacklistText(e.target.value)}
                    placeholder="kata1, kata2, kata3"
                    className="w-full px-3 py-2 flat-input text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="min-h-[44px] px-6 py-2.5 flat-btn-primary text-sm"
                >
                  {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Unit'}
                </button>
              </form>

              <div className="pt-6 border-t border-[#CAE9FF] xl:pt-0 xl:border-t-0 xl:pl-6 xl:border-l xl:border-[#CAE9FF] flex flex-col items-center text-center space-y-4">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#1B4965] font-display">
                  <QrCode className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
                  <span>QR Code Papan Menu Sekolah</span>
                </div>
                <p className="text-xs text-[#35607A]">
                  Cetak dan tempel QR ini di ruang makan atau meja distribusi agar siswa langsung melihat menu hari ini.
                </p>

                {qrDataUrl ? (
                  <div className="p-3 bg-white border border-[#8CC5DF] rounded-[2px]">
                    <img
                      src={qrDataUrl}
                      alt={`QR Code SiMBG ${sppgUnit.schoolName}`}
                      width={192}
                      height={192}
                      className="w-48 h-48"
                    />
                  </div>
                ) : (
                  <div className="w-48 h-48 flat-shimmer" aria-label="Membuat QR Code" />
                )}

                <div className="w-full space-y-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(schoolShareUrl);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="w-full min-h-[44px] px-4 py-2 flat-btn-outline text-xs text-[#1B4965] inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-[#1B4965]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                    <span>{copiedLink ? 'Tautan Tersalin' : 'Salin Tautan Sekolah'}</span>
                  </button>

                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`qr-simbg-${sppgUnit.slug}.png`}
                      className="w-full min-h-[44px] px-4 py-2 flat-btn-sky text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>Unduh Gambar QR (PNG)</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <CameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Makanan Asli"
        onClose={() => setCameraOpen(false)}
        onCapture={(res) => {
          setMenuPhotos((prev) => [...prev, res.url].slice(0, 3));
          showToast('Foto hasil kamera siap disimpan.');
        }}
      />
    </div>
  );
};
