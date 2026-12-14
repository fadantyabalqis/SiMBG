import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserCheck, X } from 'lucide-react';
import type { UserRole, VerifiedUserProfile } from '../types/simbg';
import { findBlacklistedWord, saveVerifiedUser } from '../lib/utils';

interface UserVerificationModalProps {
  open: boolean;
  actionLabel: string;
  initialProfile?: VerifiedUserProfile | null;
  onClose: () => void;
  onVerified: (profile: VerifiedUserProfile) => void;
}

export const UserVerificationModal: React.FC<UserVerificationModalProps> = ({
  open,
  actionLabel,
  initialProfile,
  onClose,
  onVerified,
}) => {
  const [name, setName] = useState(initialProfile?.name || '');
  const [role, setRole] = useState<UserRole>(initialProfile?.role || 'Siswa');
  const [schoolOrClass, setSchoolOrClass] = useState(initialProfile?.schoolOrClass || '');
  const [contact, setContact] = useState(initialProfile?.contact || '');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(initialProfile?.name || '');
    setRole(initialProfile?.role || 'Siswa');
    setSchoolOrClass(initialProfile?.schoolOrClass || '');
    setContact(initialProfile?.contact || '');
    setErrorMsg('');
  }, [open, initialProfile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanSchoolOrClass = schoolOrClass.trim();
    const cleanContact = contact.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      setErrorMsg('Nama harus diisi minimal 2 sampai 40 karakter.');
      return;
    }
    if (findBlacklistedWord(cleanName)) {
      setErrorMsg('Nama mengandung kata yang tidak diizinkan.');
      return;
    }
    if (cleanSchoolOrClass.length < 2 || cleanSchoolOrClass.length > 50) {
      setErrorMsg('Isi asal sekolah atau kelas (contoh: XI PPLG 1 atau Wali X AKL 2).');
      return;
    }

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact);
    const digitsOnly = cleanContact.replace(/[\s-]/g, '');
    const isPhone = /^(\+62|62|0)[0-9]{8,13}$/.test(digitsOnly);
    if (!isEmail && !isPhone) {
      setErrorMsg('Masukkan Email yang valid atau No. HP aktif (contoh: 081234567890).');
      return;
    }

    const profile: VerifiedUserProfile = {
      name: cleanName,
      role,
      schoolOrClass: cleanSchoolOrClass,
      contact: cleanContact,
      verifiedAt: new Date().toISOString(),
    };
    saveVerifiedUser(profile);
    onVerified(profile);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-modal-title"
      className="fixed inset-0 z-[300] bg-[#1B4965]/75 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md flat-card p-5 sm:p-6 max-h-[90dvh] overflow-y-auto pb-safe space-y-4 flat-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B4965] mb-1">
              <ShieldCheck className="w-4 h-4 text-[#5FA8D3]" aria-hidden="true" />
              <span>Verifikasi Identitas Ringan</span>
            </div>
            <h3 id="verify-modal-title" className="text-base font-bold text-[#1B4965] font-display">
              Lengkapi Data Sebelum {actionLabel}
            </h3>
            <p className="text-xs text-[#35607A] mt-0.5 leading-relaxed">
              Mencegah spam dan buzzer agar masukan siswa serta orang tua tetap terpercaya. Data tersimpan otomatis di perangkat ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal verifikasi"
            className="min-h-[44px] min-w-[44px] flat-btn-outline flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="verify-name" className="block text-xs font-bold text-[#1B4965] mb-1">
              Nama Lengkap / Panggilan *
            </label>
            <input
              id="verify-name"
              type="text"
              required
              maxLength={40}
              placeholder="Contoh: Raka Pratama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            />
          </div>

          <div>
            <span className="block text-xs font-bold text-[#1B4965] mb-1">Peran *</span>
            <div className="grid grid-cols-2 gap-2">
              {(['Siswa', 'Orang Tua/Wali'] as const).map((r) => {
                const selected = role === r;
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRole(r)}
                    className={`min-h-[44px] px-3 py-2 text-xs font-bold border transition-colors ${
                      selected
                        ? 'bg-[#1B4965] border-[#1B4965] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] border-[#8CC5DF] text-[#1B4965] hover:bg-[#ECF6FF]'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="verify-school-class" className="block text-xs font-bold text-[#1B4965] mb-1">
              Sekolah / Kelas *
            </label>
            <input
              id="verify-school-class"
              type="text"
              required
              maxLength={50}
              placeholder={role === 'Siswa' ? 'Contoh: SMK N 1 Bawang · XI PPLG 1' : 'Contoh: Wali Siswa X AKL 2'}
              value={schoolOrClass}
              onChange={(e) => setSchoolOrClass(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            />
          </div>

          <div>
            <label htmlFor="verify-contact" className="block text-xs font-bold text-[#1B4965] mb-1">
              Email atau No. HP Aktif *
            </label>
            <input
              id="verify-contact"
              type="text"
              required
              maxLength={80}
              placeholder="Contoh: 081234567890 atau nama@email.com"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 flat-input text-sm"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-[#9E1C1C] bg-[#FDECEC] border border-[#C92A2A] rounded-[2px] px-3 py-2 font-semibold">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] px-5 py-2.5 flat-btn-primary text-sm inline-flex items-center justify-center gap-2 active:scale-95 transition-transform duration-150"
          >
            <UserCheck className="w-4 h-4" aria-hidden="true" />
            <span>Simpan & Lanjutkan</span>
          </button>
        </form>
      </div>
    </div>
  );
};
