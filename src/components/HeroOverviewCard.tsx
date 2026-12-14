import React from 'react';
import { Camera, CheckCircle2, Clock } from 'lucide-react';
import type { MenuItem } from '../types/simbg';

interface HeroOverviewCardProps {
  menus: MenuItem[];
  activeMenu: MenuItem | null;
  scopeTitle?: string;
}

export const HeroOverviewCard: React.FC<HeroOverviewCardProps> = ({
  menus,
  activeMenu,
  scopeTitle = 'Status Papan Menu',
}) => {
  const totalMenus = menus.length;
  const photoReadyCount = menus.filter(
    (m) => m.stage === 'photo_ready' && m.photoUrls.length > 0,
  ).length;
  const totalReactions = menus.reduce(
    (sum, m) =>
      sum +
      (m.reactionCounts?.enak || 0) +
      (m.reactionCounts?.porsi_pas || 0) +
      (m.reactionCounts?.kurang_pas || 0) +
      (m.reactionCounts?.gasabar || 0),
    0,
  );

  const isActivePhoto =
    activeMenu?.stage === 'photo_ready' && (activeMenu.photoUrls?.length || 0) > 0;

  return (
    <section
      aria-label={scopeTitle}
      className="bg-[#ECF6FF] border border-[#8CC5DF] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center"
    >
      <div className="lg:col-span-7 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#35607A]">
            {scopeTitle}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-xs font-semibold ${
              isActivePhoto
                ? 'bg-[#BEE9E8] text-[#1B4965]'
                : 'bg-[#FFFFFF] text-[#1B4965]'
            }`}
          >
            {isActivePhoto ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#1B4965]" aria-hidden="true" />
                <span>Tahap 2: Foto Asli Tersedia</span>
              </>
            ) : (
              <>
                <Clock className="w-3.5 h-3.5 shrink-0 text-[#5FA8D3]" aria-hidden="true" />
                <span>Tahap 1: Jadwal Menu</span>
              </>
            )}
          </span>
        </div>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 bg-[#1B4965] text-[#BEE9E8] flex items-center justify-center shrink-0">
            <Camera className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1B4965] truncate">
              {activeMenu ? activeMenu.title : 'Siap Menerima Jadwal SPPG'}
            </p>
            <p className="text-xs text-[#35607A] mt-0.5 leading-relaxed">
              {isActivePhoto
                ? 'Foto asli makanan kemasan tersedia untuk dicek siswa & orang tua.'
                : 'Jadwal dirilis awal oleh dapur SPPG, foto asli menyusul saat distribusi.'}
            </p>
          </div>
        </div>
      </div>

      <dl className="lg:col-span-5 grid grid-cols-3 divide-x divide-[#8CC5DF] pt-3 border-t border-[#8CC5DF] lg:pt-0 lg:border-t-0 lg:pl-6 lg:border-l lg:border-[#8CC5DF]">
        <div className="pr-3">
          <dt className="text-[11px] font-medium text-[#35607A]">Menu Terbit</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">{totalMenus}</dd>
        </div>
        <div className="px-3">
          <dt className="text-[11px] font-medium text-[#35607A]">Foto Asli</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">{photoReadyCount}</dd>
        </div>
        <div className="pl-3">
          <dt className="text-[11px] font-medium text-[#35607A]">Reaksi Siswa</dt>
          <dd className="text-xl font-bold font-mono tabular-nums text-[#1B4965]">{totalReactions}</dd>
        </div>
      </dl>
    </section>
  );
};
