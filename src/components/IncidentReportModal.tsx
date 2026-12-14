import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  ShieldAlert,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  IncidentCategory,
  IncidentPriority,
  MenuItem,
  VerifiedUserProfile,
} from '../types/simbg';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  compressAndUploadImage,
  findBlacklistedWord,
  getStoredStudentIdentity,
  saveStudentIdentity,
  saveTicketLocally,
} from '../lib/utils';

const CATEGORIES: IncidentCategory[] = [
  'Makanan Basi/Berbau',
  'Kemasan Rusak',
  'Porsi Kurang',
  'Salah Menu',
  'Benda Asing',
  'Lainnya',
];

interface IncidentReportModalProps {
  menu: MenuItem;
  open: boolean;
  verifiedUser?: VerifiedUserProfile | null;
  onRequestVerification?: () => void;
  onClose: () => void;
  onSubmitReport: (input: {
    nickname: string;
    className: string;
    priorityLevel: IncidentPriority;
    category: IncidentCategory;
    description: string;
    photoUrl?: string;
  }) => Promise<string>;
  onGoToTracker: (ticketCode: string) => void;
}

export const IncidentReportModal: React.FC<IncidentReportModalProps> = ({
  menu,
  open,
  verifiedUser,
  onRequestVerification,
  onClose,
  onSubmitReport,
  onGoToTracker,
}) => {
  const saved = getStoredStudentIdentity();
  const [nickname, setNickname] = useState(
    verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : saved?.nickname || '',
  );
  const [className, setClassName] = useState(
    verifiedUser ? verifiedUser.schoolOrClass : saved?.className || '',
  );
  const [priorityLevel, setPriorityLevel] = useState<IncidentPriority>('evaluasi');
  const [category, setCategory] = useState<IncidentCategory>('Kemasan Rusak');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    if (verifiedUser) {
      setNickname(`${verifiedUser.name} (${verifiedUser.role})`);
      setClassName(verifiedUser.schoolOrClass);
    }
  }, [verifiedUser]);

  const handleClose = () => {
    setCreatedTicket(null);
    setPriorityLevel('evaluasi');
    setCategory('Kemasan Rusak');
    setDescription('');
    setPhotoUrl('');
    setErrorMsg('');
    setCameraOpen(false);
    onClose();
  };

  useEffect(() => {
    if (!open || cameraOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, cameraOpen]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingPhoto(true);
    try {
      const result = await compressAndUploadImage(file);
      setPhotoUrl(result.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto bukti.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = (verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : nickname).trim();
    const cleanClass = (verifiedUser ? verifiedUser.schoolOrClass : className).trim();
    const cleanDesc = description.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Isi nama pelapor minimal 2 karakter.');
      return;
    }
    if (cleanClass.length < 1) {
      setErrorMsg('Isi sekolah atau kelas kamu.');
      return;
    }
    if (cleanDesc.length < 5) {
      setErrorMsg('Jelaskan kendala makanan secara singkat (minimal 5 karakter).');
      return;
    }
    if (findBlacklistedWord(cleanDesc)) {
      setErrorMsg('Deskripsi laporan mengandung kata yang tidak sopan. Gunakan bahasa yang jelas.');
      return;
    }
    if (!photoUrl) {
      setErrorMsg('Unggah foto bukti kendala makanan agar tim SPPG dapat segera memverifikasi.');
      return;
    }

    setSubmitting(true);
    try {
      saveStudentIdentity({ nickname: cleanName, className: cleanClass });
      const code = await onSubmitReport({
        nickname: cleanName,
        className: cleanClass,
        priorityLevel,
        category,
        description: cleanDesc,
        photoUrl,
      });
      saveTicketLocally(code);
      setCreatedTicket(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim laporan kendala.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!createdTicket) return;
    try {
      await navigator.clipboard.writeText(createdTicket);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-[300] bg-[#1B4965]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full sm:max-w-lg flat-card p-5 sm:p-6 max-h-[90dvh] overflow-y-auto pb-safe space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="report-modal-title" className="text-base font-bold text-[#1B4965] font-display">
              {createdTicket ? 'Laporan Terkirim ke SPPG' : 'Lapor Kendala Makanan'}
            </h3>
            <p className="text-xs text-[#35607A] mt-0.5 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#5FA8D3]" aria-hidden="true" />
              <span>Laporan bersifat privat antara pelapor dan Admin SPPG</span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup modal laporan"
            className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {createdTicket ? (
          <div className="space-y-4 py-2">
            <div className="p-5 rounded-[2px] bg-[#BEE9E8] border border-[#62B6CB] text-[#1B4965] text-center space-y-2.5">
              <CheckCircle2 className="w-8 h-8 text-[#1B4965] mx-auto" aria-hidden="true" />
              <p className="text-xs font-bold text-[#1B4965]">Kode Tiket Laporan Kamu</p>
              <div className="flex items-center justify-center gap-2">
                <span className="text-2xl font-bold font-mono tabular-nums tracking-wider text-[#1B4965]">
                  {createdTicket}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[44px] px-4 flat-btn-outline text-xs inline-flex items-center gap-1.5 text-[#1B4965]"
                >
                  {copied ? <Check className="w-4 h-4 text-[#1B4965]" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
              <p className="text-xs text-[#35607A]">
                Simpan kode ini untuk memantau status tindak lanjut dari tim dapur SPPG.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  const code = createdTicket;
                  handleClose();
                  onGoToTracker(code);
                }}
                className="flex-1 min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm"
              >
                Lacak Status Tiket
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-5 py-2.5 flat-btn-outline text-sm"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div
              role="note"
              className="p-3 rounded-[2px] bg-[#FEF4E6] border border-[#D97706] flex items-start gap-2.5 text-xs text-[#9A4B00]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong>Catatan Darurat Medis:</strong> Jika mengalami alergi berat, mual/muntah, atau keracunan, segera hentikan makan dan <strong>hubungi pihak sekolah (UKS/wali kelas) atau petugas SPPG secara langsung</strong>.
              </p>
            </div>

            <div className="py-2.5 px-3.5 flat-surface-muted text-xs text-[#35607A]">
              Menu terkait: <strong className="text-[#1B4965]">{menu.title}</strong> ({menu.date})
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#1B4965]">
                Jenis Laporan *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={priorityLevel === 'evaluasi'}
                  onClick={() => {
                    setPriorityLevel('evaluasi');
                    if (category === 'Makanan Basi/Berbau' || category === 'Benda Asing') {
                      setCategory('Kemasan Rusak');
                    }
                  }}
                  className={`p-3 text-left border transition-colors ${
                    priorityLevel === 'evaluasi'
                      ? 'bg-[#BEE9E8] border-[#1B4965] text-[#1B4965]'
                      : 'bg-[#FFFFFF] border-[#8CC5DF] text-[#1B4965] hover:bg-[#ECF6FF]'
                  }`}
                >
                  <span className="block text-xs font-bold">
                    Bahan Evaluasi / Perbaikan Ringan
                  </span>
                  <span className="block text-[11px] text-[#35607A] mt-0.5 leading-snug">
                    Contoh: tutup ompreng sedikit penyok, kuah agak merembes, sendok kurang.
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={priorityLevel === 'prioritas'}
                  onClick={() => {
                    setPriorityLevel('prioritas');
                    if (category === 'Kemasan Rusak' || category === 'Lainnya') {
                      setCategory('Makanan Basi/Berbau');
                    }
                  }}
                  className={`p-3 text-left border transition-colors ${
                    priorityLevel === 'prioritas'
                      ? 'bg-[#FDECEC] border-[#C92A2A] text-[#9E1C1C]'
                      : 'bg-[#FFFFFF] border-[#8CC5DF] text-[#1B4965] hover:bg-[#ECF6FF]'
                  }`}
                >
                  <span className="block text-xs font-bold">
                    Kendala Prioritas / Segera Dicek
                  </span>
                  <span
                    className={`block text-[11px] mt-0.5 leading-snug ${
                      priorityLevel === 'prioritas' ? 'text-[#9E1C1C]' : 'text-[#35607A]'
                    }`}
                  >
                    Contoh: makanan basi, kemasan tumpah parah, salah menu alergen, benda asing.
                  </span>
                </button>
              </div>
            </div>

            {verifiedUser ? (
              <div className="p-3 bg-[#BEE9E8] border border-[#62B6CB] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <UserCheck className="w-4 h-4 text-[#1B4965] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-bold text-[#1B4965] truncate">
                      {verifiedUser.name} ({verifiedUser.role})
                    </p>
                    <p className="text-[#35607A] truncate">
                      {verifiedUser.schoolOrClass} · {verifiedUser.contact}
                    </p>
                  </div>
                </div>
                {onRequestVerification && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onRequestVerification();
                    }}
                    className="min-h-[36px] px-2.5 flat-btn-outline text-xs whitespace-nowrap shrink-0"
                  >
                    Ubah
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="report-nickname" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Nama Pelapor *
                  </label>
                  <input
                    id="report-nickname"
                    type="text"
                    required
                    maxLength={40}
                    placeholder="Nama kamu"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="report-class" className="block text-xs font-bold text-[#1B4965] mb-1">
                    Sekolah / Kelas *
                  </label>
                  <input
                    id="report-class"
                    type="text"
                    required
                    maxLength={30}
                    placeholder="Contoh: XI RPL 1"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="report-category" className="block text-xs font-bold text-[#1B4965] mb-1">
                Kategori Kendala *
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-description" className="block text-xs font-bold text-[#1B4965] mb-1">
                Deskripsi Singkat *
              </label>
              <textarea
                id="report-description"
                rows={3}
                required
                maxLength={1000}
                placeholder="Ceritakan bagian mana yang bermasalah dan kondisi kemasannya..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2.5 flat-input text-sm"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-[#1B4965] mb-1">
                Foto Bukti * (Otomatis dikompres &lt; 500 KB)
              </span>
              {photoUrl ? (
                <div className="relative rounded-[2px] overflow-hidden border border-[#8CC5DF] bg-[#ECF6FF]">
                  <img
                    src={photoUrl}
                    alt="Bukti kendala makanan"
                    width={640}
                    height={360}
                    className="w-full h-44 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="absolute top-2 right-2 min-h-[44px] px-4 flat-btn-outline text-xs"
                  >
                    Ganti Foto
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCameraOpen(true)}
                      disabled={uploadingPhoto}
                      className="min-h-[82px] rounded-[2px] border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex flex-col items-center justify-center gap-1.5 p-3 text-center"
                    >
                      <Camera className="w-5 h-5 text-[#5FA8D3]" aria-hidden="true" />
                      <span className="text-xs font-bold text-[#1B4965]">Ambil Foto Langsung</span>
                    </button>

                    <label
                      htmlFor="incident-photo-upload"
                      className="min-h-[82px] rounded-[2px] border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer p-3 text-center"
                    >
                      <input
                        id="incident-photo-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <Upload className="w-5 h-5 text-[#1B4965]" aria-hidden="true" />
                      <span className="text-xs font-bold text-[#1B4965]">
                        {uploadingPhoto ? 'Mengompres...' : 'Unggah dari Galeri'}
                      </span>
                    </label>
                  </div>
                  <p className="text-[11px] text-[#35607A]">Format JPEG, PNG, atau WebP</p>
                </div>
              )}
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#C92A2A] rounded-[2px] px-3.5 py-2.5 flex items-start gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" aria-hidden="true" />
                <span>{errorMsg}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingPhoto}
              className="w-full min-h-[44px] px-5 py-2.5 flat-btn-danger text-sm"
            >
              {submitting ? 'Mengirim Laporan...' : 'Kirim Laporan Kendala'}
            </button>
          </form>
        )}
      </div>

      <CameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Bukti Kendala"
        onClose={() => setCameraOpen(false)}
        onCapture={(res) => {
          setErrorMsg('');
          setPhotoUrl(res.url);
        }}
      />
    </div>
  );
};
