import React, { useMemo, useState } from 'react';
import { BadgeCheck, BookmarkCheck, Building2, Camera, Clock, MapPin, Plus, Search, ShieldAlert } from 'lucide-react';
import type { MenuItem, SppgUnit } from '../types/simbg';
import { getTodayDateStr, getUnitServedSchools } from '../lib/utils';

interface ExploreSppgViewProps {
  units: SppgUnit[];
  menus: MenuItem[];
  followedIds: string[];
  onToggleFollow: (sppgId: string) => void;
  onOpenFollowedFeed: () => void;
}

export const ExploreSppgView: React.FC<ExploreSppgViewProps> = ({
  units,
  menus,
  followedIds,
  onToggleFollow,
  onOpenFollowedFeed,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Semua');
  const today = getTodayDateStr();

  const followedUnits = useMemo(
    () => units.filter((u) => followedIds.includes(u.sppgId)),
    [units, followedIds],
  );
  const primaryUnit = followedUnits[0] || units[0];

  const districts = useMemo(() => {
    const set = new Set<string>();
    units.forEach((u) => {
      if (u.district) set.add(u.district);
    });
    return ['Semua', ...Array.from(set)];
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units.filter((u) => {
      const matchesDistrict = selectedDistrict === 'Semua' || u.district === selectedDistrict;
      if (!matchesDistrict) return false;
      if (!q) return true;
      const schools = getUnitServedSchools(u);
      return (
        u.name.toLowerCase().includes(q) ||
        schools.some((s) => s.toLowerCase().includes(q)) ||
        (u.district || '').toLowerCase().includes(q) ||
        (u.address || '').toLowerCase().includes(q)
      );
    });
  }, [units, searchQuery, selectedDistrict]);

  const primarySchools = primaryUnit ? getUnitServedSchools(primaryUnit) : [];

  return (
    <div className="space-y-6 flat-slide-up">
      <div className="pb-6 border-b border-[#8CC5DF] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#35607A]">
              Portal MBG Kabupaten Banjarnegara · Profil & Multi-SPPG
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1B4965] font-display tracking-tight text-balance">
              {followedUnits.length === 1 && primaryUnit
                ? primaryUnit.name
                : followedUnits.length > 1
                  ? `${followedUnits.length} Unit SPPG Banjarnegara Diikuti`
                  : 'Profil & Direktori SPPG Banjarnegara'}
            </h1>
            <p className="text-sm text-[#35607A] max-w-[70ch]">
              {followedUnits.length === 1 && primaryUnit
                ? `${primarySchools.length} sekolah dilayani · ${primaryUnit.address || 'Kab. Banjarnegara'}`
                : followedUnits.length > 1
                  ? `Menampilkan jadwal menu dari: ${followedUnits.map((u) => u.name).join(', ')}.`
                  : 'Tandai unit SPPG sekolah di Kabupaten Banjarnegara agar menu hariannya tampil di halaman Menu Hari Ini.'}
            </p>
          </div>
          <div className="text-left sm:text-right shrink-0">
            <p className="text-xs font-medium text-[#35607A]">Kelola SPPG ({units.length})</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#1B4965]">
              {followedIds.length} / {units.length} diikuti
            </p>
          </div>
        </div>

        {followedUnits.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {followedUnits.map((u) => (
              <span
                key={u.sppgId}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#BEE9E8] text-xs font-semibold text-[#1B4965]"
              >
                <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{u.name}</span>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#35607A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="explore-sppg-search" className="sr-only">
              Cari nama SPPG, sekolah, atau kecamatan di Banjarnegara
            </label>
            <input
              id="explore-sppg-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari sekolah, dapur SPPG, atau kecamatan (mis. Bawang, Wanayasa)..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 flat-input text-sm"
            />
          </div>
          {followedIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenFollowedFeed}
              className="min-h-[44px] px-5 py-2 flat-btn-primary text-xs sm:text-sm whitespace-nowrap shrink-0"
            >
              Lihat Menu Hari Ini
            </button>
          )}
        </div>

        <div className="flex overflow-x-auto sm:flex-wrap items-center gap-1.5 sm:gap-2 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" role="group" aria-label="Filter kecamatan Banjarnegara">
          {districts.map((dist) => {
            const active = selectedDistrict === dist;
            return (
              <button
                key={dist}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedDistrict(dist)}
                className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B4965] text-[#FFFFFF]'
                    : 'bg-[#ECF6FF] text-[#1B4965] hover:bg-[#CAE9FF]'
                }`}
              >
                {dist === 'Semua' ? 'Semua Kecamatan' : dist}
              </button>
            );
          })}
        </div>
      </div>

      {filteredUnits.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Building2 className="w-8 h-8 text-[#5FA8D3] mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-[#1B4965]">Unit SPPG tidak ditemukan</p>
          <p className="text-xs text-[#35607A]">
            Coba kata kunci lain atau pilih filter Semua Kecamatan.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#CAE9FF]">
          {filteredUnits.map((unit) => {
            const isFollowed = followedIds.includes(unit.sppgId);
            const schools = getUnitServedSchools(unit);
            const unitMenus = menus.filter((m) => m.sppgId === unit.sppgId);
            const todayMenu = unitMenus.find((m) => m.date === today) || unitMenus[0];
            const isPhotoReady = todayMenu?.stage === 'photo_ready' && todayMenu.photoUrls.length > 0;

            return (
              <article
                key={unit.sppgId}
                className="py-5 px-2 sm:px-3 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#ECF6FF]/55 transition-colors"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#35607A]">
                    <span className="font-bold text-[#5FA8D3] uppercase tracking-wider">
                      {unit.sppgId}
                    </span>
                    {unit.verificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#BEE9E8] text-[11px] font-bold text-[#1B4965]">
                        <BadgeCheck className="w-3.5 h-3.5 text-[#1B4965]" aria-hidden="true" />
                        <span>Terverifikasi Admin</span>
                      </span>
                    ) : unit.verificationStatus === 'suspended' ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FDECEC] text-[11px] font-bold text-[#9E1C1C]">
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ditangguhkan</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#FEF4E6] text-[11px] font-bold text-[#9A4B00]">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Menunggu Verifikasi Admin</span>
                      </span>
                    )}
                    {unit.district && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1B4965]">{unit.district}</span>
                      </>
                    )}
                    {isFollowed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#1B4965] bg-[#BEE9E8] px-2 py-0.5">
                          Diikuti
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-[#1B4965] font-display leading-snug">
                    {unit.name}
                  </h2>

                  {schools.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#5FA8D3]">
                        Sekolah Dilayani ({schools.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {schools.map((school, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#ECF6FF] border border-[#CAE9FF] text-xs font-medium text-[#1B4965]"
                          >
                            <Building2 className="w-3 h-3 text-[#5FA8D3] shrink-0" aria-hidden="true" />
                            <span>{school}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {unit.address && (
                    <p className="text-xs text-[#35607A] flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#5FA8D3] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{unit.address}</span>
                    </p>
                  )}

                  {todayMenu && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1B4965]">
                        {isPhotoReady ? (
                          <>
                            <Camera className="w-3.5 h-3.5 text-[#62B6CB]" aria-hidden="true" />
                            <span>Foto Asli:</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-[#5FA8D3]" aria-hidden="true" />
                            <span>Jadwal:</span>
                          </>
                        )}
                      </span>
                      <span className="font-medium text-[#1B4965]">{todayMenu.title}</span>
                      <span className="font-mono text-[#35607A]">· {unitMenus.length} menu</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    aria-pressed={isFollowed}
                    onClick={() => onToggleFollow(unit.sppgId)}
                    className={`w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-transform duration-150 ${
                      isFollowed ? 'flat-btn-primary' : 'flat-btn-outline'
                    }`}
                  >
                    {isFollowed ? (
                      <>
                        <BookmarkCheck className="w-4 h-4 text-[#BEE9E8]" aria-hidden="true" />
                        <span>Ditandai</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Ikuti SPPG</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
