import React, { useEffect, useState } from 'react';
import {
  Camera,
  Flag,
  Globe,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Upload,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import type { CommentItem, CommentVisibility, SppgUnit, VerifiedUserProfile } from '../types/simbg';
import { CameraCaptureModal } from './CameraCaptureModal';
import {
  checkCommentRateLimit,
  compressAndUploadImage,
  findBlacklistedWord,
  formatTimestamp,
  getStoredStudentIdentity,
  hashClassPin,
  recordCommentSubmitted,
  saveStudentIdentity,
} from '../lib/utils';

interface CommentsPanelProps {
  menuId: string;
  menuTitle: string;
  sppgUnit: SppgUnit;
  comments: CommentItem[];
  loading: boolean;
  error?: string;
  deviceId: string;
  verifiedUser?: VerifiedUserProfile | null;
  onRequestVerification?: () => void;
  modalOpen: boolean;
  onCloseModal: () => void;
  onSubmitComment: (input: {
    nickname: string;
    className: string;
    content: string;
    photoUrl?: string;
    visibility: CommentVisibility;
  }) => Promise<void>;
  onFlagComment: (comment: CommentItem) => Promise<void>;
  onRetryLoad?: () => void;
}

export const CommentsPanel: React.FC<CommentsPanelProps> = ({
  menuId,
  menuTitle,
  sppgUnit,
  comments,
  loading,
  error,
  deviceId,
  verifiedUser,
  onRequestVerification,
  modalOpen,
  onCloseModal,
  onSubmitComment,
  onFlagComment,
  onRetryLoad,
}) => {
  const saved = getStoredStudentIdentity();
  const [nickname, setNickname] = useState(
    verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : saved?.nickname || '',
  );
  const [className, setClassName] = useState(
    verifiedUser ? verifiedUser.schoolOrClass : saved?.className || '',
  );
  const [classPin, setClassPin] = useState('');
  const [content, setContent] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [visibility, setVisibility] = useState<CommentVisibility>('public');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  useEffect(() => {
    if (verifiedUser) {
      setNickname(`${verifiedUser.name} (${verifiedUser.role})`);
      setClassName(verifiedUser.schoolOrClass);
    }
  }, [verifiedUser]);

  useEffect(() => {
    if (!modalOpen) {
      setComposerOpen(false);
      setCameraOpen(false);
      setErrorMsg('');
    }
  }, [modalOpen]);

  const visibleComments = comments.filter(
    (c) =>
      c.status === 'visible' &&
      (c.visibility !== 'sppg_only' || c.authorDeviceId === deviceId),
  );

  useEffect(() => {
    if ((!modalOpen && !previewPhotoUrl) || cameraOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewPhotoUrl) setPreviewPhotoUrl(null);
        else onCloseModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, previewPhotoUrl, cameraOpen, onCloseModal]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingPhoto(true);
    try {
      const res = await compressAndUploadImage(file);
      setPhotoUrl(res.url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengunggah foto komentar.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleOpenComposer = () => {
    if (!verifiedUser && onRequestVerification) {
      onRequestVerification();
      return;
    }
    setComposerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!verifiedUser && onRequestVerification) {
      onRequestVerification();
      return;
    }

    const cleanName = (verifiedUser ? `${verifiedUser.name} (${verifiedUser.role})` : nickname).trim();
    const cleanClass = (verifiedUser ? verifiedUser.schoolOrClass : className).trim();
    const cleanContent = content.trim();

    if (cleanName.length < 2 || cleanName.length > 60) {
      setErrorMsg('Nama harus 2 sampai 60 karakter.');
      return;
    }
    if (cleanClass.length < 1 || cleanClass.length > 40) {
      setErrorMsg('Isi sekolah atau kelas kamu (contoh: X RPL 1).');
      return;
    }
    if (cleanContent.length < 2 || cleanContent.length > 500) {
      setErrorMsg('Komentar harus 2 sampai 500 karakter.');
      return;
    }

    if (sppgUnit.requireClassPin && sppgUnit.classPinHash) {
      if (!classPin.trim()) {
        setErrorMsg('Sekolah mengaktifkan PIN Kelas. Masukkan PIN kelas dari wali kelas atau SPPG.');
        return;
      }
      const hashed = await hashClassPin(sppgUnit.sppgId, classPin);
      if (hashed !== sppgUnit.classPinHash) {
        setErrorMsg('PIN Kelas tidak sesuai.');
        return;
      }
    }

    const badWord = findBlacklistedWord(
      `${cleanName} ${cleanContent}`,
      sppgUnit.blacklistWords || [],
    );
    if (badWord) {
      setErrorMsg(
        'Komentar ditolak filter anti-spam/kata kasar. Mohon gunakan bahasa yang sopan dan membangun.',
      );
      return;
    }

    const rateCheck = checkCommentRateLimit(cleanContent);
    if (!rateCheck.allowed) {
      setErrorMsg(rateCheck.reason || 'Mohon tunggu jeda 30 detik sebelum mengirim komentar lagi.');
      return;
    }

    setSubmitting(true);
    try {
      saveStudentIdentity({ nickname: cleanName, className: cleanClass });
      await onSubmitComment({
        nickname: cleanName,
        className: cleanClass,
        content: cleanContent,
        photoUrl: photoUrl || undefined,
        visibility,
      });
      recordCommentSubmitted(cleanContent);
      setContent('');
      setPhotoUrl('');
      setVisibility('public');
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim komentar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlag = async (c: CommentItem) => {
    if (c.flaggedByDevices.includes(deviceId) || flaggingId) return;
    setFlaggingId(c.id);
    try {
      await onFlagComment(c);
    } finally {
      setFlaggingId(null);
    }
  };

  if (!modalOpen && !previewPhotoUrl) return null;

  const photoInputId = `comment-photo-upload-${menuId}`;

  return (
    <>
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="comments-drawer-title"
          className="fixed inset-0 z-[300] bg-[#1B4965]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onCloseModal}
        >
          <div
            className="w-full sm:max-w-xl flat-card flex flex-col max-h-[88dvh] flat-slide-up overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#8CC5DF] flex items-center justify-between gap-3 bg-[#FFFFFF] shrink-0">
              <div className="min-w-0">
                <h2
                  id="comments-drawer-title"
                  className="text-base font-bold text-[#1B4965] font-display truncate"
                >
                  Komentar ({visibleComments.length}) · {menuTitle}
                </h2>
                <p className="text-xs text-[#35607A] truncate">
                  {sppgUnit.name} · Mendukung lampiran foto & opsi privat
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Tutup diskusi komentar"
                className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {composerOpen && (
                <form
                  onSubmit={handleSubmit}
                  className="pb-5 border-b border-[#8CC5DF] space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#5FA8D3]">
                      Tulis Tanggapan Baru
                    </span>
                    <button
                      type="button"
                      onClick={() => setComposerOpen(false)}
                      className="text-xs font-semibold text-[#35607A] hover:text-[#1B4965]"
                    >
                      Batal
                    </button>
                  </div>

                  {verifiedUser ? (
                    <div className="p-2.5 bg-[#BEE9E8] flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <UserCheck className="w-4 h-4 text-[#1B4965] shrink-0" aria-hidden="true" />
                        <span className="font-bold text-[#1B4965] truncate">
                          {verifiedUser.name} ({verifiedUser.role}) · {verifiedUser.schoolOrClass}
                        </span>
                      </div>
                      {onRequestVerification && (
                        <button
                          type="button"
                          onClick={onRequestVerification}
                          className="min-h-[32px] px-2.5 flat-btn-outline text-xs whitespace-nowrap shrink-0"
                        >
                          Ubah
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        maxLength={40}
                        placeholder="Nama panggilanmu"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                      />
                      <input
                        type="text"
                        required
                        maxLength={20}
                        placeholder="Kelas (mis. X RPL 1)"
                        value={className}
                        onChange={(e) => setClassName(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                      />
                    </div>
                  )}

                  {sppgUnit.requireClassPin && (
                    <input
                      type="password"
                      required
                      maxLength={20}
                      placeholder="PIN Kelas (Wajib)"
                      value={classPin}
                      onChange={(e) => setClassPin(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
                    />
                  )}

                  <div>
                    <label htmlFor={`comment-content-${menuId}`} className="sr-only">
                      Tanggapan Kamu
                    </label>
                    <textarea
                      id={`comment-content-${menuId}`}
                      rows={3}
                      required
                      maxLength={500}
                      placeholder="Bagaimana rasa, porsi, atau kualitas menu hari ini?"
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      className="w-full px-3 py-2.5 flat-input text-sm"
                    />
                  </div>

                  <div>
                    {photoUrl ? (
                      <div className="flex items-center gap-3 p-2 bg-[#ECF6FF]">
                        <img
                          src={photoUrl}
                          alt="Pratinjau foto komentar"
                          width={64}
                          height={64}
                          className="w-16 h-16 object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1B4965]">
                            Foto siap dilampirkan
                          </span>
                          <button
                            type="button"
                            onClick={() => setPhotoUrl('')}
                            className="min-h-[36px] px-3 flat-btn-outline text-xs text-[#9E1C1C]"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setCameraOpen(true)}
                          disabled={uploadingPhoto}
                          className="min-h-[44px] px-3 py-2 border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex items-center justify-center gap-1.5 text-xs font-bold text-[#1B4965]"
                        >
                          <Camera className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
                          <span>Ambil Foto</span>
                        </button>
                        <label
                          htmlFor={photoInputId}
                          className="min-h-[44px] px-3 py-2 border border-dashed border-[#62B6CB] bg-[#ECF6FF] hover:bg-[#CAE9FF]/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs font-bold text-[#1B4965]"
                        >
                          <input
                            id={photoInputId}
                            type="file"
                            accept="image/*"
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                          <Upload className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
                          <span>{uploadingPhoto ? 'Mengompres...' : 'Unggah Galeri'}</span>
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={visibility === 'public'}
                      onClick={() => setVisibility('public')}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                        visibility === 'public'
                          ? 'bg-[#1B4965] border-[#1B4965] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] border-[#8CC5DF] text-[#1B4965]'
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Publik</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={visibility === 'sppg_only'}
                      onClick={() => setVisibility('sppg_only')}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition-colors ${
                        visibility === 'sppg_only'
                          ? 'bg-[#1B4965] border-[#1B4965] text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] border-[#8CC5DF] text-[#1B4965]'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Hanya Admin SPPG</span>
                    </button>
                  </div>

                  {errorMsg && (
                    <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#C92A2A] px-3 py-2 font-semibold">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || uploadingPhoto}
                    className="w-full min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm inline-flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>{submitting ? 'Mengirim...' : 'Kirim Komentar'}</span>
                  </button>
                </form>
              )}

              {loading ? (
                <div className="space-y-3" aria-live="polite">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="py-3 border-b border-[#CAE9FF] last:border-b-0 space-y-2">
                      <div className="h-3.5 w-1/3 flat-shimmer" />
                      <div className="h-3.5 w-5/6 flat-shimmer" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="p-4 bg-[#FDECEC] space-y-2">
                  <p className="text-xs text-[#9E1C1C] font-semibold">{error}</p>
                  {onRetryLoad && (
                    <button
                      type="button"
                      onClick={onRetryLoad}
                      className="min-h-[44px] px-4 py-1.5 flat-btn-outline text-xs font-semibold text-[#1B4965]"
                    >
                      Muat Ulang Komentar
                    </button>
                  )}
                </div>
              ) : visibleComments.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <MessageSquare className="w-7 h-7 text-[#5FA8D3] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-bold text-[#1B4965]">Belum ada komentar</p>
                  <p className="text-xs text-[#35607A]">
                    Jadilah yang pertama berbagi pendapat atau foto menu hari ini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#CAE9FF]">
                  {visibleComments.map((c) => {
                    const alreadyFlagged = c.flaggedByDevices.includes(deviceId);
                    const isPrivate = c.visibility === 'sppg_only';
                    return (
                      <div key={c.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-bold text-[#1B4965]">{c.nickname}</span>
                            <span aria-hidden="true" className="text-[#35607A]">·</span>
                            <span className="text-[#35607A]">{c.className}</span>
                            <span aria-hidden="true" className="text-[#35607A]">·</span>
                            <span className="text-[#35607A] font-mono text-[11px]">
                              {formatTimestamp(c.createdAt)}
                            </span>
                            {isPrivate && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#ECF6FF] text-[11px] font-semibold text-[#1B4965]">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                <span>Privat ke SPPG</span>
                              </span>
                            )}
                          </div>
                          {!isPrivate && (
                            <button
                              type="button"
                              disabled={alreadyFlagged || flaggingId === c.id}
                              onClick={() => handleFlag(c)}
                              aria-label={
                                alreadyFlagged
                                  ? 'Komentar sudah dilaporkan'
                                  : `Laporkan komentar dari ${c.nickname}`
                              }
                              className={`min-h-[36px] min-w-[36px] px-2 text-xs inline-flex items-center justify-center gap-1 transition-colors shrink-0 ${
                                alreadyFlagged
                                  ? 'text-[#9E1C1C] bg-[#FDECEC]'
                                  : 'text-[#35607A] hover:text-[#1B4965] hover:bg-[#ECF6FF]'
                              }`}
                            >
                              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                              {c.flagCount > 0 && (
                                <span className="font-mono tabular-nums">{c.flagCount}</span>
                              )}
                            </button>
                          )}
                        </div>

                        <p className="text-sm text-[#1B4965] leading-relaxed break-words">
                          {c.content}
                        </p>

                        {c.photoUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhotoUrl(c.photoUrl || null)}
                            aria-label={`Lihat foto komentar dari ${c.nickname}`}
                            className="group relative w-28 h-28 rounded-[2px] overflow-hidden border border-[#8CC5DF] bg-[#ECF6FF] block"
                          >
                            <img
                              src={c.photoUrl}
                              alt={`Foto komentar ${c.nickname}`}
                              width={112}
                              height={112}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1.5 right-1.5 text-[#FFFFFF] drop-shadow-[0_1px_3px_rgba(15,44,61,0.95)]">
                              <ZoomIn className="w-4 h-4" aria-hidden="true" />
                            </span>
                          </button>
                        )}

                        {c.adminReplyText && (
                          <div className="mt-2 p-3 bg-[#BEE9E8] space-y-1">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1B4965]">
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Balasan Resmi {sppgUnit.name}</span>
                            </div>
                            <p className="text-xs text-[#1B4965] leading-relaxed">{c.adminReplyText}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!composerOpen && (
              <div className="px-5 py-3.5 pb-safe border-t border-[#8CC5DF] bg-[#FFFFFF] shrink-0">
                <button
                  type="button"
                  onClick={handleOpenComposer}
                  className="w-full min-h-[44px] px-4 py-2.5 flat-btn-primary text-sm inline-flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Tulis Komentar + Foto</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {previewPhotoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau foto komentar"
          className="fixed inset-0 z-[350] bg-[#1B4965]/85 flex flex-col items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="w-full max-w-2xl flex items-center justify-between text-[#FFFFFF] mb-3">
            <span className="text-sm font-semibold">Foto Tanggapan Siswa</span>
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              aria-label="Tutup foto komentar"
              className="min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF] hover:scale-110 active:scale-95 transition-transform flex items-center justify-center"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
          <img
            src={previewPhotoUrl}
            alt="Foto komentar ukuran penuh"
            width={1000}
            height={1000}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] w-auto max-w-full object-contain border border-[#FFFFFF]"
          />
        </div>
      )}

      <CameraCaptureModal
        open={cameraOpen}
        title="Ambil Foto Komentar"
        onClose={() => setCameraOpen(false)}
        onCapture={(res) => {
          setErrorMsg('');
          setPhotoUrl(res.url);
        }}
      />
    </>
  );
};
