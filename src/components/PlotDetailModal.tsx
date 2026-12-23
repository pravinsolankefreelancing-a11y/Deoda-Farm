import { useState, FormEvent } from 'react';
import {
  X,
  Compass,
  Phone,
  MessageCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MergedPlot } from '../types';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import {
  buildTelUrl,
  buildWhatsappPlotUrl,
  formatINR,
  formatNumber,
} from '../utils/formatters';
import { getEffectivePlotColor, getPlotColorMeaning } from '../utils/plotColors';

interface PlotDetailModalProps {
  plot: MergedPlot;
  onClose: () => void;
}

export function PlotDetailModal({ plot, onClose }: PlotDetailModalProps) {
  const { lang, settings, submitInquiry } = useApp();
  const t = getT(lang);

  const [formOpen, setFormOpen] = useState(true);
  const showPrices = settings.showPrices !== false;
  const effectiveColor = getEffectivePlotColor(plot, settings.colorLegend);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');

  // Proportional SVG plot diagram sizing
  const aspect = Math.max(0.45, Math.min(2.1, plot.widthM / Math.max(plot.depthM, 1)));
  const boxW = aspect >= 1 ? 156 : 156 * aspect;
  const boxH = aspect >= 1 ? 108 / aspect : 108;
  const boxX = (240 - boxW) / 2;
  const boxY = (160 - boxH) / 2 - 4;

  const statusStyles =
    plot.status === 'available'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : plot.status === 'booked'
        ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
        : 'text-rose-400 border-rose-500/40 bg-rose-500/10';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (plot.status === 'sold') {
      setFormError(t.plotModal.soldInquiryBlocked);
      return;
    }
    const trimmedPhone = phone.trim();
    const digits = trimmedPhone.replace(/\D/g, '');
    if (
      name.trim().length < 2 ||
      !/^\+?[\d\s\-()]{7,20}$/.test(trimmedPhone) ||
      digits.length < 8 ||
      digits.length > 15
    ) {
      setFormError(t.plotModal.formError);
      return;
    }
    setSubmitting(true);
    try {
      await submitInquiry({
        plotId: plot.id,
        plotNumber: plot.plotNumber,
        name: name.trim(),
        phone: trimmedPhone,
        email: email.trim() || undefined,
        preferredDate: preferredDate || undefined,
        message: message.trim() || undefined,
        website: website || undefined,
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setPreferredDate('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save your request. Please call or message on WhatsApp.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#080f1e] border border-slate-700/80 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-6 py-4 bg-[#080f1e] border-b border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{settings.projectName}</span>
              <span aria-hidden="true">·</span>
              <span>
                {plot.isCorner
                  ? t.plotModal.cornerBadge
                  : plot.plotType === 'large'
                    ? t.plotModal.largeBadge
                    : t.plotModal.standardBadge}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1">
              <h2 className="text-2xl font-bold text-white font-display tracking-tight">
                {t.plotModal.plotLabel} <span className="font-mono-num">{plot.plotNumber}</span>
              </h2>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold border rounded ${statusStyles}`}
              >
                {t.status[plot.status]}
              </span>
              {effectiveColor && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: effectiveColor }}
                    aria-hidden="true"
                  />
                  <span>{getPlotColorMeaning(effectiveColor, lang, settings.colorLegend)}</span>
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-lg border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Top Split: Proportional Blueprint Diagram + Estimated Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
            {/* Architectural Blueprint SVG */}
            <div className="rounded-xl border border-slate-800 bg-[#050a14] p-4 flex flex-col items-center justify-center">
              <svg viewBox="0 0 240 165" className="w-full max-w-[240px] h-auto">
                {/* Road frontage strip */}
                <rect x="20" y={boxY + boxH + 4} width="200" height="18" fill="#172033" />
                <line
                  x1="20"
                  y1={boxY + boxH + 13}
                  x2="220"
                  y2={boxY + boxH + 13}
                  stroke="#64748b"
                  strokeDasharray="6 5"
                  strokeWidth="1"
                />
                <text
                  x="120"
                  y={boxY + boxH + 16}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="7.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {plot.frontRoadM.toFixed(1)} m {t.plotModal.frontRoad}
                </text>

                {/* Plot rectangle */}
                <rect
                  x={boxX}
                  y={boxY}
                  width={boxW}
                  height={boxH}
                  fill={
                    effectiveColor
                      ? `${effectiveColor}33`
                      : plot.status === 'available'
                        ? 'rgba(16,185,129,0.18)'
                        : plot.status === 'booked'
                          ? 'rgba(245,158,11,0.18)'
                          : 'rgba(244,63,94,0.18)'
                  }
                  stroke={
                    effectiveColor
                      ? effectiveColor
                      : plot.status === 'available'
                        ? '#10b981'
                        : plot.status === 'booked'
                          ? '#f59e0b'
                          : '#f43f5e'
                  }
                  strokeWidth="2"
                />

                {/* Plot number centered */}
                <text
                  x={boxX + boxW / 2}
                  y={boxY + boxH / 2 + 4}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="16"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {plot.plotNumber}
                </text>

                {/* Width dimension top */}
                <text
                  x={boxX + boxW / 2}
                  y={boxY - 6}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {plot.widthM.toFixed(2)} m
                </text>

                {/* Depth dimension left */}
                <text
                  x={boxX - 7}
                  y={boxY + boxH / 2}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                  transform={`rotate(-90 ${boxX - 7} ${boxY + boxH / 2})`}
                >
                  {plot.depthM.toFixed(2)} m
                </text>
              </svg>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1">
                <Compass className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {t.facing[plot.facing]}
                  {plot.secondaryFacing ? ` / ${t.facing[plot.secondaryFacing]}` : ''}
                </span>
              </div>
            </div>

            {/* Key Value Summary */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1326] p-5 space-y-4">
              {showPrices ? (
                <div>
                  <div className="text-xs text-slate-400">{t.plotModal.estValue}</div>
                  <div className="text-3xl font-bold text-white font-mono-num mt-1">
                    {formatINR(plot.estimatedPriceINR, lang)}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-1">
                    {formatNumber(plot.areaSqft, 0)} sq.ft × ₹{formatNumber(plot.ratePerSqFt, 0)}/sq.ft
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-xs text-slate-400">{t.plotModal.netAreaSqft}</div>
                  <div className="text-3xl font-bold text-white font-mono-num mt-1">
                    {formatNumber(plot.areaSqft, 0)} sq.ft
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num mt-1">
                    {plot.dimensionsLabel}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                <div>
                  <div className="text-[11px] text-slate-400">{t.plotModal.netAreaSqm}</div>
                  <div className="text-sm font-semibold text-white font-mono-num">
                    {formatNumber(plot.areaSqm, plot.plotNumber === '41' ? 3 : 2)} m²
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">{t.plotModal.frontRoad}</div>
                  <div className="text-sm font-semibold text-white font-mono-num">
                    {plot.frontRoadM.toFixed(2)} m
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Complete Specification Table */}
          <div className="rounded-xl border border-slate-800 overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-800/80">
                {[
                  { label: t.plotModal.dimensions, value: plot.dimensionsLabel },
                  {
                    label: t.plotModal.netAreaSqm,
                    value: `${formatNumber(plot.areaSqm, plot.plotNumber === '41' ? 3 : 2)} sq.m`,
                  },
                  { label: t.plotModal.netAreaSqyd, value: `${formatNumber(plot.areaSqyd, 2)} sq.yd` },
                  { label: t.plotModal.netAreaSqft, value: `${formatNumber(plot.areaSqft, 2)} sq.ft` },
                  { label: t.plotModal.permissibleBua, value: `${formatNumber(plot.buaSqm, 2)} sq.m` },
                  { label: t.plotModal.frontRoad, value: `${plot.frontRoadM.toFixed(2)} m` },
                  {
                    label: t.plotModal.facing,
                    value: `${t.facing[plot.facing]}${
                      plot.secondaryFacing ? ` / ${t.facing[plot.secondaryFacing]}` : ''
                    }`,
                  },
                  ...(showPrices
                    ? [{ label: t.plotModal.rateLabel, value: `₹${formatNumber(plot.ratePerSqFt, 0)} / sq.ft` }]
                    : []),
                ].map((row) => (
                  <tr key={row.label} className="bg-[#091122]">
                    <td className="px-4 py-2.5 text-slate-400">{row.label}</td>
                    <td className="px-4 py-2.5 text-right text-slate-100 font-mono-num font-medium">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(plot.cadNote || plot.notes) && (
            <div className="text-xs text-slate-300 bg-slate-900/70 border border-slate-800 rounded-lg px-4 py-3 space-y-1">
              {plot.cadNote && <p>{plot.cadNote}</p>}
              {plot.notes && (
                <p className="text-emerald-300">
                  <strong className="font-semibold">{t.plotModal.notesTitle}:</strong> {plot.notes}
                </p>
              )}
            </div>
          )}

          {/* Direct Action CTAs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href={buildWhatsappPlotUrl(
                settings.whatsappNumber,
                settings.projectName,
                plot,
                lang,
                settings.surveyNumber
              )}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.plotModal.whatsappBtn}</span>
            </a>
            <a
              href={buildTelUrl(settings.phoneNumber)}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-slate-700 hover:border-slate-500 bg-slate-900 text-white font-semibold text-sm transition-colors"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>
                {t.plotModal.callBtn} · {settings.phoneNumber}
              </span>
            </a>
          </div>

          {/* Expandable Callback / Site Visit Form */}
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-[#0b1326]">
            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-semibold text-slate-100 hover:bg-slate-800/40 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span>{t.plotModal.scheduleVisitBtn}</span>
              </span>
              {formOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>

            {formOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-slate-800">
                {plot.status === 'sold' ? (
                  <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 mt-3">
                    {t.plotModal.soldInquiryBlocked}
                  </div>
                ) : submitted ? (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-200 mt-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{t.plotModal.formSuccess}</span>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3 mt-3">
                    {/* Honeypot anti-spam field hidden from humans */}
                    <input
                      type="text"
                      name="website"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                      aria-hidden="true"
                      className="hidden"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t.plotModal.formName}
                        maxLength={120}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#050a14] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={t.plotModal.formPhone}
                        maxLength={20}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#050a14] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t.plotModal.formEmail}
                        maxLength={160}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#050a14] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="date"
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        aria-label={t.plotModal.formDate}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#050a14] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t.plotModal.formMessage}
                      maxLength={1000}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#050a14] border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                    />
                    {formError && <p className="text-xs text-rose-400">{formError}</p>}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2.5 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? t.plotModal.formSubmitting : t.plotModal.formSubmit}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
