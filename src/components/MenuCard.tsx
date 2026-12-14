import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Flag,
  Flame,
  MessageSquare,
  ShieldAlert,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react';
import type { MenuItem, ReactionType, SppgUnit } from '../types/simbg';
import { formatIndoDate, getMenuPortions } from '../lib/utils';

interface MenuCardProps {
  menu: MenuItem;
  sppgUnit: SppgUnit;
  userReaction?: ReactionType | null;
  reacting?: boolean;
  commentCount?: number;
  onReact: (reaction: ReactionType) => void;
  onOpenCommentModal: () => void;
  onOpenReportModal: () => void;
}

export const MenuCard: React.FC<MenuCardProps> = ({
  menu,
  sppgUnit,
  userReaction,
  reacting,
  commentCount,
  onReact,
  onOpenCommentModal,
  onOpenReportModal,
}) => {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [brokenPhotos, setBrokenPhotos] = useState<Record<number, boolean>>({});
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [poppedReaction, setPoppedReaction] = useState<ReactionType | null>(null);
  const [overlayActive, setOverlayActive] = useState(true);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const handleReactionClick = (reaction: ReactionType) => {
    setPoppedReaction(reaction);
    window.setTimeout(() => setPoppedReaction(null), 240);
    onReact(reaction);
  };

  const photos = menu.photoUrls || [];
  const safeIndex = photos.length > 0 ? Math.min(photoIndex, photos.length - 1) : 0;
  const isPhotoReady = menu.stage === 'photo_ready' && photos.length > 0;

  const pingOverlay = useCallback(() => {
    setOverlayActive(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setOverlayActive(false);
    }, 2200);
  }, []);

  useEffect(() => {
    if (!isPhotoReady) return;
    pingOverlay();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [isPhotoReady, menu.id, pingOverlay]);

  const scrollToPhoto = (targetIdx: number) => {
    const nextIdx = (targetIdx + photos.length) % photos.length;
    setPhotoIndex(nextIdx);
    pingOverlay();
    const el = carouselRef.current;
    if (el) {
      el.scrollTo({
        left: nextIdx * el.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== photoIndex && idx >= 0 && idx < photos.length) {
      setPhotoIndex(idx);
    }
    pingOverlay();
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const reactionButtons: {
    key: ReactionType;
    emoji: string;
    label: string;
    count: number;
  }[] = [
    {
      key: 'enak',
      emoji: '😋',
      label: 'Enak',
      count: menu.reactionCounts?.enak || 0,
    },
    {
      key: 'porsi_pas',
      emoji: '🍱',
      label: 'Porsi Pas',
      count: menu.reactionCounts?.porsi_pas || 0,
    },
    {
      key: 'kurang_pas',
      emoji: '🌶️',
      label: 'Kurang Pas',
      count: menu.reactionCounts?.kurang_pas || 0,
    },
    {
      key: 'gasabar',
      emoji: '🔥',
      label: 'Gasabar',
      count: menu.reactionCounts?.gasabar || 0,
    },
  ];

  return (
    <article className="space-y-3.5 sm:space-y-4 flat-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-[#35607A] min-w-0">
          <span className="font-bold text-[#1B4965] inline-flex items-center gap-1">
            <span>{sppgUnit.name}</span>
            {sppgUnit.verificationStatus === 'verified' ? (
              <span
                title={`Terverifikasi oleh ${sppgUnit.verifiedBy || 'Admin Kab. Banjarnegara'}`}
                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1B4965] bg-[#BEE9E8] px-1.5 py-0.5 rounded-[2px]"
              >
                <BadgeCheck className="w-3 h-3 text-[#1B4965]" aria-hidden="true" />
                <span>Terverifikasi</span>
              </span>
            ) : sppgUnit.verificationStatus === 'suspended' ? (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#9E1C1C] bg-[#FDECEC] px-1.5 py-0.5 rounded-[2px]">
                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                <span>Ditangguhkan</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#9A4B00] bg-[#FEF4E6] px-1.5 py-0.5 rounded-[2px]">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>Menunggu Verifikasi</span>
              </span>
            )}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{formatIndoDate(menu.date)}</span>
        </div>

        {isPhotoReady ? (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-[2px] bg-[#BEE9E8] text-[11px] sm:text-xs font-semibold text-[#1B4965] whitespace-nowrap shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#1B4965]" aria-hidden="true" />
            <span>Foto Asli Tersedia</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-[2px] bg-[#ECF6FF] text-[11px] sm:text-xs font-semibold text-[#1B4965] whitespace-nowrap shrink-0">
            <Clock className="w-3.5 h-3.5 shrink-0 text-[#5FA8D3]" aria-hidden="true" />
            <span>Jadwal Menu</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className="lg:col-span-5">
          {isPhotoReady ? (
            <div
              className="group relative bg-[#ECF6FF] aspect-[4/3] w-full overflow-hidden rounded-[2px]"
              onMouseEnter={pingOverlay}
              onTouchStart={pingOverlay}
            >
              <div
                ref={carouselRef}
                onScroll={handleCarouselScroll}
                className="w-full h-full flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
              >
                {photos.map((src, idx) => (
                  <div key={idx} className="w-full h-full shrink-0 snap-center">
                    {!brokenPhotos[idx] ? (
                      <img
                        src={src}
                        alt={`${menu.title}, foto ${idx + 1}`}
                        width={800}
                        height={600}
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        fetchPriority={idx === 0 ? 'high' : 'auto'}
                        referrerPolicy="no-referrer"
                        onClick={() => setLightboxOpen(true)}
                        onError={() => setBrokenPhotos((prev) => ({ ...prev, [idx]: true }))}
                        className="w-full h-full object-cover cursor-zoom-in select-none"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[#ECF6FF] text-[#35607A] p-6 text-center">
                        <Utensils className="w-10 h-10 mb-2 text-[#1B4965]" aria-hidden="true" />
                        <p className="text-sm font-bold text-[#1B4965]">{menu.title}</p>
                        <p className="text-xs text-[#35607A] mt-1">Foto menu sedang tidak tersedia</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="Perbesar foto menu"
                className={`absolute top-1.5 right-1.5 min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF]/80 hover:text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(15,44,61,0.75)] flex items-center justify-center transition-opacity duration-300 group-hover:opacity-100 ${
                  overlayActive ? 'opacity-75' : 'opacity-0'
                }`}
              >
                <ZoomIn className="w-5 h-5" aria-hidden="true" />
              </button>

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToPhoto(safeIndex - 1)}
                    aria-label="Foto sebelumnya"
                    className={`hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF]/80 hover:text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(15,44,61,0.8)] items-center justify-center transition-opacity duration-300 group-hover:opacity-100 ${
                      overlayActive ? 'opacity-75' : 'opacity-0'
                    }`}
                  >
                    <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToPhoto(safeIndex + 1)}
                    aria-label="Foto berikutnya"
                    className={`hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF]/80 hover:text-[#FFFFFF] drop-shadow-[0_1px_4px_rgba(15,44,61,0.8)] items-center justify-center transition-opacity duration-300 group-hover:opacity-100 ${
                      overlayActive ? 'opacity-75' : 'opacity-0'
                    }`}
                  >
                    <ChevronRight className="w-6 h-6" aria-hidden="true" />
                  </button>
                  <div className="pointer-events-none absolute bottom-2 inset-x-3 flex items-center justify-between gap-2">
                    <div className="pointer-events-auto flex items-center gap-0.5">
                      {photos.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => scrollToPhoto(idx)}
                          aria-label={`Pilih foto ${idx + 1}`}
                          className="min-h-[32px] min-w-[20px] px-0.5 bg-transparent border-0 flex items-center justify-center"
                        >
                          <span
                            className={`block h-0.5 transition-all duration-300 drop-shadow-[0_1px_2px_rgba(15,44,61,0.8)] ${
                              idx === safeIndex
                                ? `w-5 bg-white ${overlayActive ? 'opacity-90' : 'opacity-55 group-hover:opacity-95'}`
                                : `w-2.5 bg-white ${overlayActive ? 'opacity-45' : 'opacity-25 group-hover:opacity-55'}`
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums text-[#FFFFFF]/85 drop-shadow-[0_1px_3px_rgba(15,44,61,0.8)] font-bold transition-opacity duration-300 group-hover:opacity-95 ${
                        overlayActive ? 'opacity-80' : 'opacity-0'
                      }`}
                    >
                      {safeIndex + 1} / {photos.length}
                    </span>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="aspect-[4/3] bg-[#ECF6FF] text-[#1B4965] rounded-[2px] px-6 py-8 flex flex-col items-center justify-center text-center">
              <div className="w-11 h-11 bg-[#1B4965] text-[#BEE9E8] flex items-center justify-center mb-3">
                <Camera className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#1B4965]">
                Tahap 1 · Jadwal Menu Dirilis
              </p>
              <p className="text-xs text-[#35607A] max-w-[36ch] mt-1 leading-relaxed">
                Foto asli makanan akan diunggah saat jam distribusi dimulai.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-3 sm:space-y-3.5 min-w-0">
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-2xl font-bold text-[#1B4965] font-display tracking-tight text-balance">
              {menu.title}
            </h2>

            {menu.allergens && menu.allergens.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-[#FDECEC] text-[#9E1C1C] font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#C92A2A]" aria-hidden="true" />
                  <span>Alergen: {menu.allergens.join(', ')}</span>
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={detailsOpen}
              onClick={() => setDetailsOpen((prev) => !prev)}
              className="min-h-[44px] px-3.5 py-2 flat-btn-outline text-xs inline-flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-transform duration-150"
            >
              <span>{detailsOpen ? 'Tutup Detail' : `Detail Menu & Gizi (${menu.components.length})`}</span>
              {detailsOpen ? (
                <ChevronUp className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#1B4965]" aria-hidden="true" />
              )}
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenCommentModal}
                aria-label={`Buka komentar (${commentCount ?? 0})`}
                title={`Komentar (${commentCount ?? 0})`}
                className="relative min-h-[44px] min-w-[44px] px-2.5 flat-btn-primary inline-flex items-center justify-center active:scale-95 transition-transform duration-150"
              >
                <MessageSquare className="w-5 h-5" aria-hidden="true" />
                {typeof commentCount === 'number' && commentCount > 0 && (
                  <span className="ml-1 font-mono tabular-nums text-[11px] font-bold">
                    {commentCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={!isPhotoReady}
                onClick={onOpenReportModal}
                aria-label="Lapor kendala makanan"
                title={
                  !isPhotoReady
                    ? 'Laporan aktif setelah foto asli makanan tersedia'
                    : 'Lapor kendala makanan ke SPPG'
                }
                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center active:scale-95 transition-transform duration-150 ${
                  isPhotoReady
                    ? 'flat-btn-danger'
                    : 'bg-[#ECF6FF] text-[#35607A]'
                }`}
              >
                <Flag className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {detailsOpen && (() => {
            const portions = getMenuPortions(menu);
            return (
              <div className="pt-3 pb-1 space-y-3 border-t border-[#CAE9FF] flat-slide-up">
                {(portions.large.calories || portions.large.proteinGrams || portions.small.calories || portions.small.proteinGrams) && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#5FA8D3]">
                      Catatan Gizi & Standar Porsi
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 bg-[#ECF6FF] border border-[#CAE9FF] rounded-[2px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1B4965]">Porsi Besar</span>
                          <span className="text-[11px] font-medium text-[#35607A]">
                            {portions.large.targetLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#35607A]">
                          {typeof portions.large.calories === 'number' && portions.large.calories > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5 text-[#5FA8D3]" aria-hidden="true" />
                              <strong className="font-mono tabular-nums text-[#1B4965]">~{portions.large.calories}</strong>
                              <span>kkal</span>
                            </span>
                          )}
                          {typeof portions.large.proteinGrams === 'number' && portions.large.proteinGrams > 0 && (
                            <span>
                              Protein <strong className="font-mono tabular-nums text-[#1B4965]">{portions.large.proteinGrams} g</strong>
                            </span>
                          )}
                        </div>
                        {portions.large.servingNotes && (
                          <p className="text-[11px] text-[#35607A] leading-relaxed">
                            {portions.large.servingNotes}
                          </p>
                        )}
                      </div>

                      <div className="p-3 bg-[#ECF6FF] border border-[#CAE9FF] rounded-[2px] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1B4965]">Porsi Kecil</span>
                          <span className="text-[11px] font-medium text-[#35607A]">
                            {portions.small.targetLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#35607A]">
                          {typeof portions.small.calories === 'number' && portions.small.calories > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Flame className="w-3.5 h-3.5 text-[#5FA8D3]" aria-hidden="true" />
                              <strong className="font-mono tabular-nums text-[#1B4965]">~{portions.small.calories}</strong>
                              <span>kkal</span>
                            </span>
                          )}
                          {typeof portions.small.proteinGrams === 'number' && portions.small.proteinGrams > 0 && (
                            <span>
                              Protein <strong className="font-mono tabular-nums text-[#1B4965]">{portions.small.proteinGrams} g</strong>
                            </span>
                          )}
                        </div>
                        {portions.small.servingNotes && (
                          <p className="text-[11px] text-[#35607A] leading-relaxed">
                            {portions.small.servingNotes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {menu.notes && (
                  <p className="text-xs sm:text-sm text-[#35607A] leading-relaxed max-w-[65ch]">
                    <strong className="text-[#1B4965]">Catatan Dapur:</strong> {menu.notes}
                  </p>
                )}

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                  {menu.components.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-center gap-2.5 py-1 border-b border-[#CAE9FF] text-xs sm:text-sm text-[#1B4965]"
                    >
                      <span className="text-xs font-mono tabular-nums text-[#5FA8D3] font-bold shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="truncate font-medium">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}

          <div className="pt-2.5 border-t border-[#CAE9FF]">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {reactionButtons.map((btn) => {
                const isSelected = userReaction === btn.key;
                const isPopping = poppedReaction === btn.key;
                const disabled = Boolean(userReaction) || reacting;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    disabled={disabled}
                    aria-pressed={isSelected}
                    onClick={() => handleReactionClick(btn.key)}
                    className={`min-h-[44px] px-3 py-1.5 text-xs inline-flex items-center justify-between sm:justify-start gap-2 whitespace-nowrap shrink-0 active:scale-95 transition-transform duration-150 ${
                      isPopping ? 'flat-scale-pop' : ''
                    } ${
                      isSelected
                        ? 'flat-btn-primary'
                        : userReaction
                          ? 'bg-[#ECF6FF] text-[#35607A]'
                          : 'flat-btn-outline'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true">{btn.emoji}</span>
                      <span>{btn.label}</span>
                    </span>
                    <span
                      className={`font-mono tabular-nums text-xs px-1.5 py-0.5 rounded-[2px] ${
                        isSelected ? 'bg-[#BEE9E8] text-[#1B4965]' : 'bg-[#ECF6FF] text-[#1B4965]'
                      }`}
                    >
                      {btn.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {lightboxOpen && isPhotoReady && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau foto ${menu.title}`}
          className="fixed inset-0 z-[300] bg-[#1B4965]/85 flex flex-col items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="w-full max-w-3xl flex items-center justify-between text-[#FFFFFF] mb-3">
            <span className="text-sm font-semibold truncate">{menu.title}</span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Tutup pratinjau foto"
              className="min-h-[44px] min-w-[44px] bg-transparent border-0 text-[#FFFFFF] hover:scale-110 active:scale-95 transition-transform flex items-center justify-center"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
          <img
            src={photos[safeIndex]}
            alt={menu.title}
            width={1200}
            height={900}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[80vh] w-auto max-w-full object-contain border border-[#FFFFFF]"
          />
        </div>
      )}
    </article>
  );
};
