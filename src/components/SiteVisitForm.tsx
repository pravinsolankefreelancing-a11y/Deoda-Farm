import { useEffect, useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getT } from '../data/translations';
import { MergedPlot } from '../types';

interface SiteVisitFormProps {
  preselectedPlot: MergedPlot | null;
}

export function SiteVisitForm({ preselectedPlot }: SiteVisitFormProps) {
  const { lang, plots, submitInquiry } = useApp();
  const t = getT(lang);

  const selectablePlots = plots.filter((p) => p.status !== 'sold');

  const [selectedPlotId, setSelectedPlotId] = useState<string>(
    preselectedPlot && preselectedPlot.status !== 'sold' ? preselectedPlot.id : ''
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (preselectedPlot?.id) {
      setSelectedPlotId(preselectedPlot.status !== 'sold' ? preselectedPlot.id : '');
      setSubmitted(false);
    }
  }, [preselectedPlot?.id, preselectedPlot?.status]);

  useEffect(() => {
    if (!selectedPlotId) return;
    const match = plots.find((p) => p.id === selectedPlotId);
    if (match && match.status === 'sold') {
      setSelectedPlotId('');
    }
  }, [plots, selectedPlotId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const digits = trimmedPhone.replace(/[^\d]/g, '');
    if (
      trimmedName.length < 2 ||
      !/^\+?[\d\s\-()]{7,20}$/.test(trimmedPhone) ||
      digits.length < 8 ||
      digits.length > 15
    ) {
      setError(t.plotModal.formError);
      return;
    }

    const picked = selectablePlots.find((p) => p.id === selectedPlotId);
    if (selectedPlotId && !picked) {
      setSelectedPlotId('');
      setError(t.plotModal.soldInquiryBlocked);
      return;
    }
    setSubmitting(true);
    try {
      await submitInquiry({
        plotId: picked ? picked.id : 'general-site-visit',
        plotNumber: picked ? picked.plotNumber : 'General',
        name: trimmedName,
        phone: trimmedPhone,
        preferredDate: preferredDate || undefined,
        message: message.trim() || undefined,
        website: website || undefined,
      });
      setSubmitted(true);
      setName('');
      setPhone('');
      setPreferredDate('');
      setMessage('');
      setWebsite('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.plotModal.formError);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-2xl border border-emerald-500/40 bg-[#080f1e] p-6 flex flex-col items-start justify-center gap-3 min-h-[220px]">
        <CheckCircle2 className="w-7 h-7 text-emerald-400" />
        <h3 className="font-display text-lg font-bold text-white">{t.visitForm.successTitle}</h3>
        <p className="text-sm text-slate-300 leading-relaxed">{t.plotModal.formSuccess}</p>
        <button
          type="button"
          onClick={() => setSubmitted(false)}
          className="mt-2 px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-xs font-semibold text-white cursor-pointer transition-colors"
        >
          {t.visitForm.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-[#080f1e] p-6 space-y-4"
      noValidate
    >
      <div className="space-y-1">
        <p className="text-xs text-emerald-400 font-medium">{t.visitForm.kicker}</p>
        <h3 className="font-display text-xl font-bold text-white">{t.visitForm.title}</h3>
        <p className="text-xs text-slate-400">{t.visitForm.subtitle}</p>
      </div>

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
        <div className="space-y-1">
          <label htmlFor="visit-name" className="text-xs text-slate-300 block">
            {t.plotModal.formName} *
          </label>
          <input
            id="visit-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.visitForm.namePlaceholder}
            required
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050b17] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white placeholder:text-slate-500"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="visit-phone" className="text-xs text-slate-300 block">
            {t.plotModal.formPhone} *
          </label>
          <input
            id="visit-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            required
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050b17] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white placeholder:text-slate-500 font-mono-num"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="visit-plot" className="text-xs text-slate-300 block">
            {t.visitForm.plotOptional}
          </label>
          <select
            id="visit-plot"
            value={selectedPlotId}
            onChange={(e) => setSelectedPlotId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050b17] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white cursor-pointer"
          >
            <option value="">{t.visitForm.anyPlot}</option>
            {selectablePlots.map((p) => (
              <option key={p.id} value={p.id}>
                {t.plotModal.plotLabel} {p.plotNumber} · {p.areaSqm.toFixed(0)} m² ({t.status[p.status]})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="visit-date" className="text-xs text-slate-300 block">
            {t.plotModal.formDate}
          </label>
          <input
            id="visit-date"
            type="date"
            value={preferredDate}
            onChange={(e) => setPreferredDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#050b17] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white font-mono-num"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="visit-msg" className="text-xs text-slate-300 block">
          {t.plotModal.formMessage}
        </label>
        <textarea
          id="visit-msg"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t.visitForm.msgPlaceholder}
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#050b17] border border-slate-800 focus:border-emerald-500/70 focus:outline-none text-sm text-white placeholder:text-slate-500 resize-none"
        />
      </div>

      {error && (
        <p className="text-xs text-rose-400" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
      >
        <Send className="w-4 h-4" />
        <span>{submitting ? t.plotModal.formSubmitting : t.visitForm.submitBtn}</span>
      </button>
    </form>
  );
}
